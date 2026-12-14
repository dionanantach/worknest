import { completeLogin } from '../src/server/auth/principal.mjs';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { randomUUID,createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
const claims={iss:'https://accounts.google.com',sub:'synthetic-'+randomUUID()},binding=createHash('sha256').update(JSON.stringify([claims.iss,claims.sub])).digest('hex'),tokens={access_token:'SYNTHETIC_ACCESS',refresh_token:'SYNTHETIC_REFRESH',expires_in:300,scope:'openid'};
try{
 const first=await completeLogin(v,claims,tokens),second=await completeLogin(v,{...claims,email:'renamed@example.invalid'},{...tokens,refresh_token:undefined},first);
 assert.notEqual(first,second);assert.equal(await v.authorize(first),null);assert.equal(await v.authorize(second),binding);assert.equal((await v.credential(binding)).value.refresh_token,tokens.refresh_token);
 await assert.rejects(()=>completeLogin(v,{...claims,sub:'different-subject'},tokens,second),/ACCOUNT_MISMATCH/);
 assert.equal(await v.authorize(second),binding);
 await assert.rejects(()=>completeLogin(v,{...claims,iss:'https://attacker.invalid'},tokens),/IDENTITY_REJECTED/);
 const third=await v.issueSession(binding);await v.revoke(binding);assert.equal(await v.authorize(second),null);assert.equal(await v.authorize(third),null);
 writeFileSync('docs/evidence/02-principal-validation.json',JSON.stringify({status:'PASS_REMOTE_PRINCIPAL_SESSION_ROTATION',upstreamClaims:'synthetic validated-claims boundary; actual OIDC validation tested separately',issuerSubjectBinding:true,emailChangeDoesNotChangePrincipal:true,sessionRotationRejectsOldId:true,absentRefreshTokenPreserved:true,wrongAccountReconnectRejected:true,wrongIssuerRejected:true,revokeRejectsAllSessions:true},null,2));
 console.log('PASS: actual remote login completion rotates sessions, binds issuer+subject, preserves offline token, rejects reconnect account mismatch and revokes all sessions. Claims synthetic.');
}catch{console.log('FAIL: principal/session rotation validation; no raw secrets/errors printed.');process.exitCode=1;}
finally{await v.sql`DELETE FROM pw_control.sessions WHERE binding=${binding}`;await v.sql`DELETE FROM pw_control.credentials WHERE binding=${binding}`;}
