import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),worker=fork(new URL('../spike/core-google-worker.mjs',import.meta.url),[],{stdio:['ignore','ignore','ignore','ipc']}),traces=[];let sequence=0;
try{
 const pointer=(await v.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0],google=new DevelopmentGoogleRepository(v,pointer.binding),repository=new SheetsWorkspaceRepository(google,pointer,pointer.binding),before=await repository.read(),parent=before.state.Tasks.find(t=>!t.deleted_at&&t.status==='todo');assert.ok(parent);
 const call=async(table,action,id,expectedVersion,data={})=>{
  const command={operationId:randomUUID(),table,action,id,expectedVersion,data},current=++sequence;
  const result=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('TIMEOUT')),45000),listener=r=>{if(r.sequence===current){clearTimeout(timer);worker.off('message',listener);resolve(r);}};worker.on('message',listener);worker.send({sequence:current,binding:pointer.binding,command});});
  traces.push(result);assert.equal(result.status,200);await delay(1300);return result;
 };
 const ids={Areas:randomUUID(),Projects:randomUUID(),Subtasks:randomUUID()};
 for(const table of ['Areas','Projects']){
  const id=ids[table];await call(table,'create',id,0,{name:table==='Areas'?'=SYNTHETIC_LITERAL_TEXT':'Synthetic lifecycle project'});
  await call(table,'update',id,1,{description:'Synthetic edit'});await call(table,'update',id,2,{status:'archived'});await call(table,'update',id,3,{status:'active'});await call(table,'delete',id,4);await call(table,'restore',id,5);
 }
 await call('Subtasks','create',ids.Subtasks,0,{task_id:parent.id,title:'Synthetic lifecycle child'});await call('Subtasks','update',ids.Subtasks,1,{is_completed:true});await call('Subtasks','delete',ids.Subtasks,2);await call('Subtasks','restore',ids.Subtasks,3);
 const after=await repository.read();assert.equal(after.state.Areas.find(r=>r.id===ids.Areas).name,'=SYNTHETIC_LITERAL_TEXT');assert.equal(after.state.Areas.find(r=>r.id===ids.Areas).version,6);assert.equal(after.state.Projects.find(r=>r.id===ids.Projects).version,6);assert.equal(after.state.Subtasks.find(r=>r.id===ids.Subtasks).version,4);assert.equal(after.state.Tasks.find(r=>r.id===parent.id).status,parent.status);
 writeFileSync('docs/evidence/03-entity-lifecycle-live.json',JSON.stringify({status:'PASS_REAL_GOOGLE_ENTITY_LIFECYCLE',areasCreateUpdateArchiveActivateDeleteRestore:true,projectsCreateUpdateArchiveActivateDeleteRestore:true,subtaskCreateCompleteDeleteRestore:true,parentCompletionUnchanged:true,formulaLikeTextStoredLiteral:true,traces,verificationCounts:google.counts},null,2));console.log('PASS: actual Google Areas/Projects lifecycle, subtask CRUD/restore without parent completion, and formula-like literal text.');
}catch(error){console.log('FAIL: entity lifecycle safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('google-core-entity-lifecycle.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{worker.kill();}
