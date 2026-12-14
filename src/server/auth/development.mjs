import 'server-only';
import { authorizationScopes,driveMetadataScope,driveManageScope } from './scopes.mjs';
import { operationalLog } from '../security/operational-log.mjs';
import { rateLimit } from '../control/rate-limit.mjs';
import * as oidc from 'openid-client';
import {attachmentScopes,completeDriveAttachment} from '../documents/drive-connections.mjs';
import { completeLogin } from './principal.mjs';
import { mkdirSync, chmodSync } from 'node:fs';
import { resolve } from 'node:path';
import { PersistentVault } from '../control/vault.mjs';
import { NeonVault } from '../control/neon-vault.mjs';

export const sessionCookie = '__Host-pw_session';
export const pendingCookie = '__Host-pw_oauth';
export const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
export function localOrigin() {
  const origin = process.env.APP_ORIGIN;
  if (process.env.APP_ENV !== 'local' || !['sqlite-development','neon-development'].includes(process.env.CONTROL_PROVIDER) || !origin || !['127.0.0.1','localhost'].includes(new URL(origin).hostname)) throw new Error('INTEGRATION_NOT_CONFIGURED');
  return origin;
}
export function checkHost(request) {
  const origin = localOrigin();
  if (request.headers.get('host') !== new URL(origin).host) throw new Error('FORBIDDEN');
  return origin;
}
export function checkOrigin(request) {
  const origin = checkHost(request);
  if (request.headers.get('origin') !== origin) throw new Error('FORBIDDEN');
  return origin;
}
export function vault() {
  localOrigin();
  if(process.env.CONTROL_PROVIDER==='neon-development')return new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
  const directory = resolve('.local-control'); mkdirSync(directory,{recursive:true,mode:0o700}); chmodSync(directory,0o700);
  const path = resolve(directory,'control.sqlite');
  const store = new PersistentVault(path,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
  chmodSync(path,0o600); return store;
}
export async function configuration() {
  // Discovery contains provider metadata only; never log request/response credential bodies.
  return oidc.discovery(new URL('https://accounts.google.com'),process.env.GOOGLE_CLIENT_ID,process.env.GOOGLE_CLIENT_SECRET,undefined,{execute:[oidc.enableNonRepudiationChecks]});
}
export async function begin(store,{calendarBinding,tasksBinding,reauthBinding,driveBinding,driveAttachBinding,driveAttachSessionHash,driveManage,driveExpectedSource}={}) {
  if(store.sql)await rateLimit(store,'oauth:local-loopback',{limit:20});
  const config = await configuration(), verifier=oidc.randomPKCECodeVerifier(), nonce=oidc.randomNonce(), state=oidc.randomState();
  const redirectUri=new URL('/api/auth/callback',localOrigin()).href;
  const scopes=driveAttachBinding?attachmentScopes+(driveManage?' '+driveManageScope:''):authorizationScopes({calendar:!!calendarBinding,tasks:!!tasksBinding,drive:!!driveBinding,driveManage});
  const id=await store.pending({verifier,nonce,state,redirectUri,requestedScopes:scopes,issuedAt:Date.now(),...(driveAttachBinding?{purpose:'drive-attachment',ownerBinding:driveAttachBinding,ownerSessionHash:driveAttachSessionHash,...(driveExpectedSource?{expectedSource:driveExpectedSource}:{}),driveManage}:{}),...(calendarBinding||tasksBinding||reauthBinding||driveBinding?{expectedBinding:calendarBinding??tasksBinding??reauthBinding??driveBinding}:{}),...(tasksBinding?{tasks:true}:{}),...(driveBinding?{drive:true}:{}),...(reauthBinding?{reauth:true}:{})});
  const url=oidc.buildAuthorizationUrl(config,{redirect_uri:redirectUri,scope:scopes,include_granted_scopes:!driveAttachBinding,access_type:'offline',prompt:driveAttachBinding?'select_account consent':calendarBinding||tasksBinding||driveBinding?'consent':'select_account',state,nonce,code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256'});
  return {id,url};
}
export async function callback(store, url, pendingId, oldSessionId) {
  const pending=await store.consumePending(pendingId);
  if (!pending) throw new Error('OAUTH_STATE_MISSING_OR_EXPIRED');
  if (url.origin !== localOrigin()) throw new Error('CALLBACK_ORIGIN_MISMATCH');
  if (url.pathname !== '/api/auth/callback') throw new Error('OAUTH_REJECTED');
  const config=await configuration();
  let tokens;
  try { tokens=await oidc.authorizationCodeGrant(config,url,{expectedState:pending.state,expectedNonce:pending.nonce,pkceCodeVerifier:pending.verifier,idTokenExpected:true}); }
  catch(error) {
    const safeCodes=['OAUTH_RESPONSE_BODY_ERROR','OAUTH_INVALID_RESPONSE','OAUTH_INVALID_REQUEST','OAUTH_RESPONSE_IS_NOT_CONFORM','OAUTH_HTTP_REQUEST_FORBIDDEN','OAUTH_REQUEST_PROTOCOL_FORBIDDEN','OAUTH_JWT_TIMESTAMP_CHECK_FAILED','OAUTH_JWT_CLAIM_COMPARISON_FAILED','OAUTH_KEY_SELECTION_FAILED'];
    const code=safeCodes.includes(error?.code)?error.code:'OIDC_EXCHANGE_FAILURE';
    const reason=['invalid_grant','invalid_client','invalid_request'].includes(error?.error)?error.error:'none';
    operationalLog('oauth_exchange_failure',code,reason); throw Object.assign(new Error('IDENTITY_REJECTED'),{driveAttachment:pending.purpose==='drive-attachment'});
  }
  if(pending.purpose==='drive-attachment'){try{await completeDriveAttachment(store,pending,tokens.claims(),{...tokens,scope:tokens.scope??''},oldSessionId);return {session:oldSessionId,driveAttachment:true,preserveSession:true};}catch(error){throw Object.assign(error,{driveAttachment:true});}}
  const session=await completeLogin(store,tokens.claims(),{...tokens,scope:tokens.scope??pending.requestedScopes??''},oldSessionId,pending.expectedBinding,pending.issuedAt);
  const calendarGranted=(tokens.scope??pending.requestedScopes??'').split(' ').includes('https://www.googleapis.com/auth/calendar.events.owned');
  if(pending.expectedBinding&&!pending.reauth&&!pending.drive&&!pending.tasks)operationalLog('calendar_consent_result',calendarGranted?'owned_granted':'owned_not_granted');
  return {session,tasksRequested:!!pending.tasks,tasksGranted:(tokens.scope??pending.requestedScopes??'').split(' ').includes('https://www.googleapis.com/auth/tasks'),calendarRequested:!!pending.expectedBinding&&!pending.reauth&&!pending.drive&&!pending.tasks,calendarGranted,reauthRequested:!!pending.reauth,driveRequested:!!pending.drive,driveGranted:(tokens.scope??pending.requestedScopes??'').split(' ').includes(driveMetadataScope)};
}
