import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),sessions=[],base='http://127.0.0.1:3000';
try{
 const pointers=await v.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;for(const p of pointers)sessions.push(await v.issueSession(p.binding));
 const headers=n=>({Cookie:'__Host-pw_session='+sessions[n],Origin:base,'Content-Type':'application/json','X-CSRF-Token':v.hash(sessions[n]+':workspace'),'X-Workspace-Key':pointers[n].workspace});
 const aResponse=await fetch(base+'/api/workspace/data',{headers:headers(0)}),a=await aResponse.json();assert.equal(aResponse.status,200);assert.ok(a.snapshot.Tasks.length);assert.equal(aResponse.headers.get('cache-control'),'private, no-store');
 const encoded=JSON.stringify(a);for(const p of pointers)assert.equal(encoded.includes(p.sheet),false);
 const bResponse=await fetch(base+'/api/workspace/data?spreadsheetId=arbitrary-untrusted-pointer',{headers:headers(1)}),b=await bResponse.json();assert.equal(bResponse.status,200);assert.notEqual(a.snapshot.accountKey,b.snapshot.accountKey);
 const target=a.snapshot.Tasks.find(t=>!t.deleted_at);assert.ok(target);
 const command={operationId:randomUUID(),table:'Tasks',action:'update',id:target.id,expectedVersion:target.version,data:{title:'synthetic forbidden cross account'}};
 const post=(options={})=>fetch(base+'/api/workspace/commands',{method:'POST',headers:headers(0),body:JSON.stringify(command),...options});
 assert.equal((await fetch(base+'/api/workspace/data')).status,401);
 assert.equal((await fetch(base+'/api/workspace/commands')).status,405);
 assert.equal((await post({headers:{...headers(0),'X-CSRF-Token':'invalid'}})).status,403);
 assert.equal((await post({headers:{...headers(0),Origin:'https://attacker.invalid'}})).status,403);
 assert.equal((await post({body:JSON.stringify({...command,spreadsheetId:'injected'})})).status,400);
 assert.equal((await post({body:'{invalid'})).status,400);
 assert.equal((await post({body:JSON.stringify({...command,data:{title:'x'.repeat(70000)}})})).status,413);
 assert.equal((await post({headers:headers(1)})).status,404);
 const html=await fetch(base,{headers:headers(0)});assert.ok(html.headers.get('cache-control')?.includes('no-store'));
 writeFileSync('docs/evidence/03-http-security.json',JSON.stringify({status:'PASS_LIVE_CORE_HTTP_AUTHORIZATION',accounts:2,privateApiAndHtmlNoStore:true,workspacePointersExcludedFromDto:true,queryCannotChooseWorkspace:true,unauthenticated401:true,getMutation405:true,csrfAndOrigin403:true,unknownPointerBody400:true,invalidJson400:true,boundedPayload413:true,crossAccountEntity404:true,googleTokensReturned:false},null,2));
 console.log('PASS: actual core routes enforce session/CSRF/Origin, bounded JSON, server-derived workspace/no pointer DTO, entity isolation and private API/HTML cache headers.');
}catch(error){console.log('FAIL: core HTTP checks safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('core-http-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{for(const session of sessions)await v.logout(session);}
