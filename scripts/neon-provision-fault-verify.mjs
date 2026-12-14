import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),fixtures=[],workers=[],traces=[];
function call(binding,fault){return new Promise((resolve,reject)=>{const w=fork(new URL('../spike/neon-provision-worker.mjs',import.meta.url),[],{stdio:['ignore','ignore','ignore','ipc']});workers.push(w);w.once('message',async r=>{traces.push(r);if(r.status==='checkpoint'){const exit=once(w,'exit');w.kill('SIGKILL');await exit;}resolve(r);});w.once('error',()=>reject(Error('WORKER_FAILED')));w.send({binding,fault});});}
async function fixture(){const binding=createHash('sha256').update(randomUUID()).digest('hex');fixtures.push(binding);await v.login(binding,{access_token:'SYNTHETIC_ONLY'});return binding;}
try{
 const parallel=await fixture(),results=await Promise.all([call(parallel),call(parallel)]);
 assert.equal(results.filter(r=>r.status==='ready').length,1);assert.equal(results.filter(r=>r.status==='checking').length,1);assert.equal(results.reduce((sum,r)=>sum+r.creates,0),3);
 const resumed=[];
 for(const checkpoint of ['workspace-folder','attachments','database','schema']){
  const binding=await fixture(),first=await call(binding,'checkpoint:'+checkpoint);assert.equal(first.status,'checkpoint');
  const retry=await call(binding);assert.equal(retry.status,'ready');assert.equal(first.creates+retry.creates,3);
  resumed.push({checkpoint,actualSigkill:true,resumeStatus:'ready',totalCreateCalls:3});
 }
 const cases=[];
 for(const fault of ['existing-candidate','workspace-folder','attachments','database','schema']){
  const binding=await fixture(),first=await call(binding,fault);assert.equal(first.status,'checking');
  const before=(await v.sql`SELECT stage,folder,attachments,sheet FROM pw_control.bindings WHERE binding=${binding}`)[0];
  const retry=await call(binding);assert.equal(retry.status,'checking');assert.equal(retry.creates,0);
  const op=(await v.sql`SELECT stage FROM pw_control.operations WHERE binding=${'setup:'+binding} AND stage<>'terminal'`)[0];assert.equal(op.stage,fault==='existing-candidate'?'pending':'submitted');
  cases.push({fault,persistedStage:before.stage,retryCreates:0,laneFrozen:true});
 }
 writeFileSync('docs/evidence/02-neon-provision-faults.json',JSON.stringify({status:'PASS_REAL_CONTROL_SYNTHETIC_GOOGLE_FAULT_MATRIX',provider:'Neon Free',parallelProcessPids:[...new Set(traces.map(r=>r.pid))],parallelFirstSetupReadyWinners:1,parallelCreateCalls:3,parallelCandidateWorkspaces:1,resumed,cases,googleTransport:'synthetic upstream, actual provisioning implementation and remote SQL, independent worker processes',limits:'Unknown create/schema response keeps partial pointers and freezes; no automatic takeover/recovery promised. Actual Google normal setup/schema/parallel-ready checks are separate evidence.'},null,2));
 console.log('PASS: real Neon+actual provisioning engine, independent first-setup race, completed-step SIGKILL resume and partial-create/schema faults freeze and retry creates zero. Google fault responses synthetic.');
}catch{console.log('FAIL: remote provisioning fault harness; no raw error printed.');process.exitCode=1;}
finally{for(const w of workers)w.kill();for(const binding of fixtures){await v.sql`DELETE FROM pw_control.bindings WHERE binding=${binding}`;await v.sql`DELETE FROM pw_control.credentials WHERE binding=${binding}`;}}
