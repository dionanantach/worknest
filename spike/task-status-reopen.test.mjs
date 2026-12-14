import test from 'node:test';
import assert from 'node:assert/strict';
import {taskRows} from '../src/lib/task-workspace.ts';
import {executeCommand,coreTables} from '../src/server/workspace/domain.mjs';
const today='2026-12-06';
test('all statuses retain completed and cancelled cards; explicit filters still work',()=>{
 const rows=['todo','in_progress','done','cancelled'].map(status=>({id:status,title:status,status}));
 rows.push({id:'trash',title:'Trash',status:'done',deleted_at:'x'});
 const ids=status=>taskRows(rows,{status,today}).map(row=>row.id).sort();
 assert.deepEqual(ids('all'),['cancelled','done','in_progress','todo']);
 assert.deepEqual(ids('active'),['in_progress','todo']);
 assert.deepEqual(ids('done'),['done']);
 assert.deepEqual(ids('cancelled'),['cancelled']);
});
test('completed and cancelled tasks can be reopened with current version and completion reset',()=>{
 let state=Object.fromEntries(coreTables.map(table=>[table,[]]));
 const id=crypto.randomUUID();
 const change=(action,data)=>{const row=state.Tasks.find(row=>row.id===id);state=executeCommand(state,{operationId:crypto.randomUUID(),table:'Tasks',action,id,expectedVersion:row?.version??0,data}).state;return state.Tasks.find(row=>row.id===id);};
 change('create',{title:'Tugas sintetis'});
 for(const terminal of ['done','cancelled']){
  const closed=change('update',{status:terminal});
  if(terminal==='done')assert.ok(closed.completed_at);
  const reopened=change('update',{status:'in_progress'});
  assert.equal(reopened.status,'in_progress');
  assert.ok(!reopened.completed_at);
  assert.ok(taskRows(state.Tasks,{status:'all',today}).some(row=>row.id===id));
 }
});
