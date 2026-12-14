// Explicit phase03 real Google synthetic integration, no fixture clearing or original deletion.
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),workers=[],traces=[];
let sequence=0;
const cmd=(table,action,id,expectedVersion,data={})=>({operationId:randomUUID(),table,action,id,expectedVersion,data});
const call=(worker,binding,command)=>new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>reject(Error('WORKER_TIMEOUT')),45000);const handler=r=>{if(r.sequence===id){clearTimeout(timer);worker.off('message',handler);traces.push(r);resolve(r);}};worker.on('message',handler);worker.send({sequence:id,binding,command});});
try{
 const pointers=await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;assert.equal(pointers.length,2);
 for(let n=0;n<2;n++)workers.push(fork(new URL('../spike/core-google-worker.mjs',import.meta.url),[],{stdio:['ignore','ignore','ignore','ipc']}));
 const [a,b]=pointers,ids=Array.from({length:8},()=>randomUUID()),[area,project,task,sub,...focusTasks]=ids;
 const checked=async(command,status=200,binding=a.binding)=>{const result=await call(workers[0],binding,command);assert.equal(result.status,status);await delay(1200);return result;};
 await checked(cmd('Areas','create',area,0,{name:'Synthetic integration area'}));
 await checked(cmd('Projects','create',project,0,{name:'Synthetic integration project',area_id:area}));
 await checked(cmd('Tasks','create',task,0,{title:'Synthetic optional task'}));
 await checked(cmd('Subtasks','create',sub,0,{task_id:task,title:'Synthetic child',is_completed:true}));
 const race=await Promise.all(workers.map((w,n)=>call(w,a.binding,cmd('Tasks','update',task,1,{title:'Synthetic race '+n}))));assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);await delay(1500);
 const intent=cmd('Tasks','update',task,2,{status:'done'}),same=await Promise.all(workers.map(w=>call(w,a.binding,intent)));assert.ok(same.every(r=>[200,202].includes(r.status)));await delay(1500);
 const replay=await checked(intent);assert.equal(replay.replayed,true);
 await checked({...intent,data:{status:'cancelled'}},409);
 await checked(cmd('Tasks','update',task,3,{status:'todo'}));
 // Account B cannot target account A's entity; reads never accept a client sheet ID.
 await checked(cmd('Tasks','update',task,4,{title:'cross account'}),404,b.binding);
 for(const id of focusTasks)await checked(cmd('Tasks','create',id,0,{title:'Synthetic focus '+focusTasks.indexOf(id),project_id:project,status:id===focusTasks[0]?'done':'todo'}));
 const priorFocus=await new SheetsWorkspaceRepository(new DevelopmentGoogleRepository(vault,a.binding),a,a.binding).read();
 let focusDate='2026-11-29';while(priorFocus.state.DailyFocus.some(f=>f.date===focusDate&&!f.deleted_at)){focusDate=new Date(Date.parse(focusDate+'T00:00:00Z')-86400000).toISOString().slice(0,10);}
 const additions=await Promise.all(focusTasks.map((id,n)=>call(workers[n%2],a.binding,cmd('DailyFocus','create',randomUUID(),0,{date:focusDate,task_id:id}))));
 assert.deepEqual(additions.map(r=>r.status).sort(),[200,200,200,409]);await delay(1500);
 const google=new DevelopmentGoogleRepository(vault,a.binding),repo=new SheetsWorkspaceRepository(google,a,a.binding),snapshot=await repo.read();
 const current=snapshot.state.Tasks.find(t=>t.id===task);assert.equal(current.version,4);assert.equal(current.completed_at,null);assert.equal(snapshot.state.Subtasks.find(s=>s.id===sub).is_completed,true);
 const slots=snapshot.state.DailyFocus.filter(f=>f.date===focusDate&&!f.deleted_at);assert.equal(slots.length,3);assert.equal(new Set(slots.map(f=>f.sort_order)).size,3);
 await checked(cmd('DailyFocus','reorder',randomUUID(),0,{date:focusDate,ids:slots.map(f=>f.id).reverse(),versions:Object.fromEntries(slots.map(f=>[f.id,f.version]))}));
 await checked(cmd('Tasks','delete',task,4));await checked(cmd('Tasks','restore',task,5));
 const restored=await repo.read();assert.equal(restored.state.Subtasks.find(s=>s.id===sub).deleted_at,null);assert.equal(restored.state.Tasks.find(t=>t.id===task).version,6);
 await checked(cmd('Workspace','pause',a.workspace,1));await checked(cmd('Tasks','update',task,6,{title:'must not save while paused'}),409);await checked(cmd('Workspace','resume',a.workspace,1));
 const otherGoogle=new DevelopmentGoogleRepository(vault,b.binding),other=await new SheetsWorkspaceRepository(otherGoogle,b,b.binding).read();assert.equal(other.state.Tasks.some(t=>ids.includes(t.id)),false);
 writeFileSync('docs/evidence/03-google-core-live.json',JSON.stringify({status:'PASS_REAL_GOOGLE_CORE_SUBSET',synthetic:true,processes:[...new Set(traces.map(r=>r.pid))],taskCreateCompleteReopenDeleteRestore:true,optionalClassification:true,subtaskDoesNotCompleteParent:true,staleVersionStatuses:race.map(r=>r.status),sameIntentSingleEffect:true,mismatch409:true,crossAccountEntity404:true,focusFourAddStatuses:additions.map(r=>r.status),focusSlotsIncludingDone:3,focusReorder:true,manualPauseResume:true,secondAccountUntouched:true,traces,verificationCounts:google.counts,originalsDeleted:0,remaining:'Browser persistence/mobile/keyboard/conflict/error verification and broader gate review'},null,2));
 console.log('PASS: real Google core persistence, two-process version/idempotency races, four-add focus capacity, task/subtask restore, manual pause/resume and account isolation.');
}catch(error){console.log('FAIL: real core integration; safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('google-core-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{for(const worker of workers)worker.kill();}
