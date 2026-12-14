import { NeonVault } from '../src/server/control/neon-vault.mjs';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),sessions=[];
const base='http://127.0.0.1:3000';
try{
  const pointers=await vault.sql`SELECT binding FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;assert.equal(pointers.length,2);
  for(const pointer of pointers)sessions.push(await vault.issueSession(pointer.binding));
  const headers=id=>({Cookie:'__Host-pw_session='+id});
  for(const session of sessions){const r=await fetch(base+'/api/auth/status',{headers:headers(session)});assert.equal(r.status,200);assert.equal((await r.json()).signedIn,true);assert.equal(r.headers.get('cache-control'),'private, no-store');}
  const operations=await vault.sql`SELECT operation FROM pw_control.operations WHERE binding=${'workspace:'+pointers[0].binding} AND stage='terminal' LIMIT 1`;assert.ok(operations.length);
  const path='/api/operations/'+operations[0].operation;
  assert.equal((await fetch(base+path,{headers:headers(sessions[0])})).status,200);
  assert.equal((await fetch(base+path+'?workspace=other-account',{headers:headers(sessions[1])})).status,404);
  assert.equal((await fetch(base+path)).status,401);
  assert.equal((await fetch(base+'/api/auth/login')).status,405);
  assert.equal((await fetch(base+'/api/auth/login',{method:'POST',headers:{Origin:'https://invalid.example'}})).status,403);
  assert.equal((await fetch(base+'/api/auth/logout',{method:'POST',headers:{...headers(sessions[0]),Origin:base,'Content-Type':'application/x-www-form-urlencoded'},body:'csrf=invalid'})).status,403);
  const setupHeaders={...headers(sessions[0]),Origin:base,'Content-Type':'application/x-www-form-urlencoded'};
  assert.equal((await fetch(base+'/api/workspace',{method:'POST',headers:setupHeaders,body:'csrf=invalid'})).status,403);
  const setup=await fetch(base+'/api/workspace',{method:'POST',headers:setupHeaders,body:new URLSearchParams({csrf:vault.hash(sessions[0]+':setup')})});
  assert.equal(setup.status,200);assert.equal((await setup.json()).status,'ready');
  const pending=await vault.pending({state:'synthetic-expected',nonce:'synthetic-nonce',verifier:'synthetic-verifier',redirectUri:base+'/api/auth/callback'});
  const rejected=await fetch(base+'/api/auth/callback?code=synthetic-not-a-google-code&state=wrong&returnTo=https%3A%2F%2Fattacker.invalid',{redirect:'manual',headers:{Cookie:'__Host-pw_oauth='+pending}});
  assert.equal(rejected.status,303);assert.equal(rejected.headers.get('location'),base+'/auth/development?result=rejected');
  assert.equal(rejected.headers.get('set-cookie').includes('__Host-pw_session'),false);assert.equal(await vault.consumePending(pending),null);
  const replay=await fetch(base+'/api/auth/callback?code=synthetic-not-a-google-code&state=synthetic-expected',{redirect:'manual',headers:{Cookie:'__Host-pw_oauth='+pending}});
  assert.equal(replay.headers.get('location'),base+'/auth/development?result=rejected');
  const loggedOut=await fetch(base+'/api/auth/logout',{method:'POST',redirect:'manual',headers:{...headers(sessions[0]),Origin:base,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({csrf:vault.hash(sessions[0]+':logout')})});
  assert.equal(loggedOut.status,303);
  assert.equal((await (await fetch(base+'/api/auth/status',{headers:headers(sessions[0])})).json()).signedIn,false);
  assert.equal((await (await fetch(base+'/api/auth/status',{headers:headers(sessions[1])})).json()).signedIn,true);
  writeFileSync('docs/evidence/02-neon-runtime-live.json',JSON.stringify({status:'PASS_REMOTE_SESSION_ROUTE_SUBSET',accounts:2,ownOperation200:true,otherAccountOperation404:true,unauthenticatedOperation401:true,getLogin405:true,crossOriginLogin403:true,missingCsrfLogout403:true,revokedSessionReplayRejected:true,otherSessionPreserved:true,privateNoStore:true,workspaceSetupValidated:true,setupMissingCsrf403:true,wrongStateAndPendingReplayRejected:true,maliciousReturnToIgnored:true,googleTokensReturned:false,remaining:'Full auth attack/key rotation/fault matrix and multi-instance host validation still required'},null,2));
  console.log('PASS: Next routes with remote sessions enforce account-bound operation lookup, CSRF/origin, no-store and logout replay rejection.');
}catch(error){console.log('FAIL: runtime auth/session route verification; safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('neon-runtime-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{for(const session of sessions)await vault.logout(session);}
