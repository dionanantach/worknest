import { createHash } from 'node:crypto';
// Called only after openid-client cryptographically validates issuer/audience/expiry/nonce.
export async function completeLogin(store,claims,tokens,oldSessionId,expectedBinding,authStartedAt=Date.now()){
  if(typeof claims?.sub!=='string'||!claims.sub||claims.iss!=='https://accounts.google.com')throw Error('IDENTITY_REJECTED');
  const binding=createHash('sha256').update(JSON.stringify([claims.iss,claims.sub])).digest('hex');
  if(expectedBinding&&expectedBinding!==binding)throw Error('ACCOUNT_MISMATCH');
  const prior=oldSessionId?await store.authorize(oldSessionId):null;
  if(prior&&prior!==binding)throw Error('ACCOUNT_MISMATCH');
  await store.login(binding,{access_token:tokens.access_token,refresh_token:tokens.refresh_token,expires_at:Date.now()+Number(tokens.expires_in??0)*1000,scope:tokens.scope??'',profile_email:typeof claims.email==='string'?claims.email:null},{authStartedAt});
  if(oldSessionId)await store.logout(oldSessionId);
  return store.issueSession(binding,Date.now(),{authenticatedAt:Date.now()});
}
