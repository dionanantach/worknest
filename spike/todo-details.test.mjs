import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {coreTables,executeCommand,validateCoreState} from '../src/server/workspace/domain.mjs';
import {normalizeTodoSchedule,todoSchedule,todoParentId,todoDeadlineInstant} from '../src/config/todo-details.mjs';
import {taskDeadlineEvents} from '../src/lib/task-calendar.mjs';
import {todayWork} from '../src/lib/today-work.mjs';
const day='2026-12-03',now=day+'T00:00:00Z';
const initial=()=>({...Object.fromEntries(coreTables.map(t=>[t,[]])),Settings:[{key:'timezone',value_json:'"Asia/Makassar"',version:1}]});
const command=(action,id,data,expectedVersion=0)=>({operationId:randomUUID(),table:'Tasks',action,id,expectedVersion,data:['create_todo','update_todo'].includes(action)?{timezoneVersion:1,...data}:data});
const apply=(state,c)=>executeCommand(state,c,now);
test('To-do create stores Task, optional parent and timed deadline in one changeset; future date stays visible',()=>{
 let state=initial();const parentId=randomUUID();state=apply(state,command('create',parentId,{title:'Parent'})).state;
 const id=randomUUID(),result=apply(state,command('create_todo',id,{title:'Child',parentTaskId:parentId,deadline:{date:'2026-12-10',time:'17:30'}}));
 assert.deepEqual(result.changes.map(c=>c.table),['Tasks','Relations','Relations']);assert.equal(result.state.Tasks.find(t=>t.id===id).due_date,'2026-12-10');assert.equal(todoParentId(result.state.Relations,id),parentId);assert.equal(todoSchedule(result.state.Relations,result.state.Tasks.find(t=>t.id===id)).time,'17:30');assert.equal(todoDeadlineInstant(todoSchedule(result.state.Relations,result.state.Tasks.find(t=>t.id===id))),'2026-12-10T17:30:00+08:00');validateCoreState(result.state);assert.ok(todayWork(result.state,day,'Asia/Makassar').todos.some(t=>t.id===id));assert.equal(state.Tasks.length,1);
});
test('switch timed to all-day, clear deadline/parent, reject stale version without changing original',()=>{
 const id=randomUUID();let state=apply(initial(),command('create_todo',id,{title:'Free',parentTaskId:null,deadline:{date:day,time:'13:15'}})).state;
 state=apply(state,command('update_todo',id,{title:'Free',parentTaskId:null,deadline:{date:day,time:null}},1)).state;assert.equal(todoSchedule(state.Relations,state.Tasks[0]).time,null);
 assert.throws(()=>apply(state,command('update_todo',id,{title:'Stale',parentTaskId:null,deadline:{date:null,time:null}},1)),e=>e.code==='CONFLICT');assert.equal(state.Tasks[0].title,'Free');
 state=apply(state,command('update_todo',id,{title:'Free',parentTaskId:null,deadline:{date:null,time:null}},2)).state;assert.equal(state.Tasks[0].due_date,null);assert.equal(state.Relations.filter(r=>!r.deleted_at&&r.target_type==='task_schedule').length,1);validateCoreState(state);
});
test('parent foreign/deleted/self/cycle and invalid deadline cannot partially create or update',()=>{
 let state=initial();const a=randomUUID(),b=randomUUID();state=apply(state,command('create_todo',a,{title:'A',parentTaskId:null,deadline:{date:null,time:null}})).state;state=apply(state,command('create_todo',b,{title:'B',parentTaskId:a,deadline:{date:null,time:null}})).state;
 for(const parentTaskId of [a,b])assert.throws(()=>apply(state,command('update_todo',a,{title:'Changed',parentTaskId,deadline:{date:null,time:null}},1)),e=>e.code==='TODO_PARENT_CYCLE');
 assert.throws(()=>apply(state,command('create_todo',randomUUID(),{title:'Foreign',parentTaskId:randomUUID(),deadline:{date:null,time:null}})),e=>e.code==='REFERENCE_UNAVAILABLE');
 assert.throws(()=>apply(state,command('create_todo',randomUUID(),{title:'Bad',parentTaskId:null,deadline:{date:null,time:'15:00'}})),e=>e.code==='INVALID_DEADLINE');assert.equal(state.Tasks.length,2);assert.equal(state.Tasks[0].title,'A');
});
test('deadline validation handles invalid dates/hours, nonexistent and ambiguous DST times',()=>{
 for(const v of [{date:'2026-02-30',time:null},{date:day,time:'24:00'},{date:day,time:'8:30'},{date:day,time:'12:60'},{date:day,time:'12:00',extra:true},{date:false,time:null},{date:day,time:0}])assert.throws(()=>normalizeTodoSchedule(v,'Asia/Makassar'));
 assert.throws(()=>normalizeTodoSchedule({date:'2026-03-08',time:'02:30'},'America/New_York'),/NONEXISTENT/);assert.throws(()=>normalizeTodoSchedule({date:'2026-11-01',time:'01:30'},'America/New_York'),/AMBIGUOUS/);assert.throws(()=>normalizeTodoSchedule({date:day,time:null},'Invalid/Zone'));
});
test('ordinary Task rescheduling synchronizes deadline metadata; direct metadata tampering is denied',()=>{
 const id=randomUUID();let state=apply(initial(),command('create_todo',id,{title:'Timed',parentTaskId:null,deadline:{date:day,time:'17:00'}})).state;
 state=apply(state,command('update',id,{due_date:'2026-12-04'},1)).state;assert.equal(todoSchedule(state.Relations,state.Tasks[0]).date,'2026-12-04');assert.equal(todoSchedule(state.Relations,state.Tasks[0]).time,'17:00');validateCoreState(state);
 const rel=state.Relations[0];assert.throws(()=>executeCommand(state,{operationId:randomUUID(),table:'Relations',action:'delete',id:rel.id,expectedVersion:rel.version,data:{}},now),e=>e.code==='TODO_METADATA_SERVER_ONLY');
 state=apply(state,command('update',id,{due_date:null},2)).state;assert.equal(todoSchedule(state.Relations,state.Tasks[0]).time,null);validateCoreState(state);
});

test('timezone version prevents silently using a different zone than the form showed',()=>{const id=randomUUID();assert.throws(()=>apply(initial(),command('create_todo',id,{title:'Stale zone',timezoneVersion:0,parentTaskId:null,deadline:{date:day,time:'10:00'}})),e=>e.code==='CONFLICT');});

test('calendar projects timed deadlines at the stored zone and all-day deadlines with exclusive end',()=>{
 const id=randomUUID();let state=apply(initial(),command('create_todo',id,{title:'Calendar deadline',parentTaskId:null,deadline:{date:day,time:'17:30'}})).state;
 let events=taskDeadlineEvents(state.Tasks,day,'2026-12-04',state.Relations,'Asia/Makassar');assert.equal(events[0].start.dateTime,'2026-12-03T17:30:00+08:00');assert.equal(events[0].start.date,undefined);
 state=apply(state,command('update_todo',id,{parentTaskId:null,deadline:{date:day,time:null}},1)).state;events=taskDeadlineEvents(state.Tasks,day,'2026-12-04',state.Relations,'Asia/Makassar');assert.equal(events[0].start.date,day);assert.equal(events[0].end.date,'2026-12-04');
});
test('deleting source and parent remains valid for export/retention and restores the source safely',()=>{
 let state=initial();const parent=randomUUID(),id=randomUUID();state=apply(state,command('create',parent,{title:'Parent'})).state;state=apply(state,command('create_todo',id,{title:'Child',parentTaskId:parent,deadline:{date:day,time:'10:00'}})).state;state=apply(state,command('delete',parent,{},1)).state;validateCoreState(state);state=apply(state,command('delete',id,{},1)).state;validateCoreState(state);state=apply(state,command('restore',id,{},2)).state;validateCoreState(state);assert.equal(todoSchedule(state.Relations,state.Tasks.find(t=>t.id===id)).time,'10:00');
});

test('switching to all-day avoids applying an old hour at a DST gap on the new date',()=>{const id=randomUUID(),seed=initial();seed.Settings[0].value_json='"America/New_York"';let state=apply(seed,command('create_todo',id,{title:'DST',parentTaskId:null,deadline:{date:'2026-03-07',time:'02:30'}})).state;state=apply(state,command('update_todo',id,{parentTaskId:null,deadline:{date:'2026-03-08',time:null}},1)).state;validateCoreState(state);assert.equal(todoSchedule(state.Relations,state.Tasks[0]).time,null);});

test('title or parent edits preserve the original deadline instant after workspace timezone changes',()=>{const id=randomUUID();let state=apply(initial(),command('create_todo',id,{title:'Zone',parentTaskId:null,deadline:{date:day,time:'17:30'}})).state;state.Settings[0]={...state.Settings[0],version:2,value_json:'"Asia/Tokyo"'};state=apply(state,command('update_todo',id,{title:'Renamed',timezoneVersion:2,parentTaskId:null,deadline:{date:day,time:'17:30'}},1)).state;const schedule=todoSchedule(state.Relations,state.Tasks[0]);assert.equal(schedule.timeZone,'Asia/Makassar');assert.equal(todoDeadlineInstant(schedule),'2026-12-03T17:30:00+08:00');});
test('a cycle introduced by manual relation editing fails full-state validation',()=>{const a=randomUUID(),b=randomUUID();let state=apply(initial(),command('create_todo',a,{title:'A',parentTaskId:null,deadline:{date:null,time:null}})).state;state=apply(state,command('create_todo',b,{title:'B',parentTaskId:a,deadline:{date:null,time:null}})).state;const parent=state.Relations.find(r=>r.relation_kind==='todo_parent');state.Relations.push({...parent,id:randomUUID(),source_id:a,target_id:b});assert.throws(()=>validateCoreState(state),e=>e.code==='SCHEMA_REPAIR_REQUIRED');});
