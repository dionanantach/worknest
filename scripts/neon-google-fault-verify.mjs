import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID,createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
const workers=[],traces=[];
function start(body){
 const worker=fork(new URL('../spike/neon-google-fault-worker.mjs',import.meta.url),[],{stdio:['ignore','ignore','ignore','ipc']});workers.push(worker);
 const messages=[],waiters=[];
 worker.on('message',message=>{messages.push(message);traces.push({stage:message.stage,pid:message.pid,counts:message.counts});for(const wake of waiters.splice(0))wake();});
 worker.send({type:'run',...body});
 return {worker,async stage(name){for(let n=0;n<300;n++){const found=messages.find(m=>m.stage===name);if(found)return found;if(messages.some(m=>m.stage==='unknown'))throw Error('WORKER_UNKNOWN');await Promise.race([new Promise(r=>waiters.push(r)),delay(100)]);}throw Error('WORKER_TIMEOUT');}};
}
try{
 const pointer=(await vault.sql`SELECT binding,sheet FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0];assert.ok(pointer);
 const google=new DevelopmentGoogleRepository(vault,pointer.binding),cases=[];
 for(const mode of ['delayed-apply','lost-response','before-submit']){
   const operation=randomUUID(),lane='g02-fault:'+randomUUID(),hash=createHash('sha256').update(operation).digest('hex');
   const running=start({binding:pointer.binding,lane,operation,hash,mode});
   const owned=await running.stage('claimed');
   if(mode==='before-submit'){
     const exited=once(running.worker,'exit');running.worker.kill('SIGKILL');await exited;
     assert.equal((await control.claim(lane,randomUUID(),hash)).status,'frozen');
     // Protocol submits durably before any Google call. Observed process exit plus
     // durable pending (not submitted) proves this worker cannot issue a downstream call.
     const record=(await vault.sql`SELECT stage FROM pw_control.operations WHERE binding=${lane} AND operation=${operation}`)[0];
     assert.equal(record.stage,'pending');
     await control.finishKnownTerminal(lane,operation,owned.capability,{httpStatus:503});
     assert.equal((await control.claim(lane,operation,hash)).result.httpStatus,503);
     cases.push({mode,result:'known_not_submitted_after_observed_exit',reportedSuccess:false,automaticUnlock:false});continue;
   }
   await running.stage('submitted');
   if(mode==='delayed-apply'){
     await delay(1200); // beyond simulated 1s lease; this implementation has no lease TTL.
     assert.equal((await control.claim(lane,randomUUID(),hash)).status,'frozen');
     assert.equal((await control.claim(lane,operation,hash)).status,'submitted');
     running.worker.send({type:'resume'});await running.stage('terminal');
     assert.equal((await control.claim(lane,operation,hash)).status,'terminal');
     cases.push({mode,result:'successor_blocked_until_original_known_terminal',waitMs:1200});
   }else{
     await running.stage('applied');
     const exited=once(running.worker,'exit');running.worker.kill('SIGKILL');await exited;
     assert.equal((await control.claim(lane,randomUUID(),hash)).status,'frozen');
     const read=await google.request('sheets',`spreadsheets/${pointer.sheet}/values/${encodeURIComponent('_Spike!A5')}`);
     assert.equal(read.values?.[0]?.[0],operation); // positive commit marker, not inferred from absence/time
     // Test supervisor holds original capability, observed actual exit, and positive Google commit.
     await control.finishKnownTerminal(lane,operation,owned.capability,{httpStatus:200});
     assert.equal((await control.claim(lane,operation,hash)).status,'terminal');
     cases.push({mode,result:'positive_marker_reconciled_after_observed_process_exit',secondMutation:false});
   }
   const read=await google.request('sheets',`spreadsheets/${pointer.sheet}/values/${encodeURIComponent('_Spike!A5')}`);assert.equal(read.values?.[0]?.[0],operation);
 }
 // Real adapter unavailable before claim -> no Google invocation; does not depend on provider failover.
 const unavailable=new NeonControlStore(process.env.CONTROL_DATABASE_URL);let googleCalls=0;
 unavailable.sql=async()=>{throw Error('INJECTED_CONTROL_OUTAGE');};
 await assert.rejects(async()=>{await unavailable.claim('g02-outage',randomUUID(),'a'.repeat(64));googleCalls++;});assert.equal(googleCalls,0);
 writeFileSync('docs/evidence/02-neon-google-faults.json',JSON.stringify({status:'PASS_REMOTE_AND_LIVE_GOOGLE_FAULT_SUBSET',synthetic:true,cases,controlOutageBypassCalls:googleCalls,traces,supervisorReadCounts:google.counts,limits:'Fault stages injected by IPC; actual Neon/Google calls. No TTL takeover. Unproven lanes intentionally frozen; pending-only crash resolved after observed exit and durable pre-submit stage proof. Recovery supervisor is test-only, no automatic production recovery claimed.'},null,2));
 console.log('PASS: real Neon/Google delayed submit, lost response+SIGKILL+positive-marker reconciliation, crash-before-submit stage/exit proof, and injected control outage fail closed.');
}catch{console.log('FAIL: G02 fault verification; unknown lane remains frozen. No raw error or credential printed.');process.exitCode=1;}
finally{for(const worker of workers)if(!worker.killed)worker.kill();}
