import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { readFileSync,writeFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),workers=[];
try{
  await vault.sql.query(readFileSync('src/server/control/neon-refresh-schema.sql','utf8'));
  const pointers=await vault.sql`SELECT binding FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;assert.equal(pointers.length,2);
  for(let i=0;i<2;i++)workers.push(fork(new URL('../spike/neon-google-refresh-worker.mjs',import.meta.url),[],{stdio:['ignore','ignore','ignore','ipc']}));
  let sequence=0;const evidence=[];
  const call=(worker,binding)=>new Promise((resolve,reject)=>{
    const id=++sequence;
    const timer=setTimeout(()=>{worker.off('message',handler);reject(Error('REFRESH_TEST_TIMEOUT'));},45000);
    const handler=r=>{if(r.sequence===id){clearTimeout(timer);worker.off('message',handler);resolve(r);}};
    worker.on('message',handler);worker.send({sequence:id,binding});
  });
  for(const {binding} of pointers){
    const before=await vault.credential(binding);assert.ok(before.value.refresh_token);
    // Explicit synthetic-expiry stimulus; no grant revoke or productivity write.
    assert.equal(await vault.refreshCommit(binding,before.revision,{expires_at:0}),true);
    const started=performance.now();const replies=await Promise.all(Array.from({length:20},(_,i)=>call(workers[i%2],binding)));
    assert.ok(replies.every(r=>r.status==='ready'));assert.equal(replies.filter(r=>r.refreshed).length,1);
    assert.equal(new Set(replies.map(r=>r.revision)).size,1);
    const after=await vault.credential(binding);assert.ok(after.value.refresh_token);assert.ok(after.value.expires_at>Date.now());
    evidence.push({requests:20,googleRefreshCalls:1,requesterProcesses:[...new Set(replies.map(r=>r.pid))],elapsedMs:performance.now()-started,credentialAdvanced:true,refreshTokenRetained:true});
  }
  writeFileSync('docs/evidence/02-google-refresh-live.json',JSON.stringify({status:'PASS_REAL_GOOGLE_REFRESH_REMOTE_COORDINATION',accounts:2,results:evidence,tokenValuesPrinted:false,remaining:'Refresh-versus-revoke fault with provider, key rotation, auth attack and write ambiguity matrix still required'},null,2));
  console.log('PASS: 20 requests across two processes produced exactly one real Google refresh per account; encrypted credential version advanced and refresh token retained.');
}catch{console.log('BLOCKED: live refresh verification did not complete; inspect redacted state, never retry unknown refresh blindly.');process.exitCode=2;}
finally{for(const worker of workers)worker.kill();}
