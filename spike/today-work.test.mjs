import test from 'node:test';
import assert from 'node:assert/strict';
import {todayWork,eventOnDay,completedToday} from '../src/lib/today-work.mjs';
const day='2026-12-03',zone='Asia/Makassar';
test('today uses local agenda boundaries and exclusive all-day end, including spanning events',()=>{
 assert.equal(eventOnDay({start:{dateTime:'2026-12-02T16:30:00Z'},end:{dateTime:'2026-12-02T17:00:00Z'}},day,zone),true);
 assert.equal(eventOnDay({start:{date:'2026-12-02'},end:{date:day}},day,zone),false);
 assert.equal(eventOnDay({start:{date:'2026-12-02'},end:{date:'2026-12-04'}},day,zone),true);
 assert.equal(eventOnDay({start:{dateTime:'2026-12-02T14:00:00Z'},end:{dateTime:'2026-12-02T16:00:00Z'}},day,zone),false);
});
test('today checklist respects focus, start/deadline/linked scheduled event and active status',()=>{
 const s={DailyFocus:[{id:'slot',date:day,task_id:'focus'}],Tasks:[{id:'focus',due_date:day},{id:'start',start_date:day},{id:'due',due_date:day},{id:'scheduled'},{id:'inbox'},{id:'old',due_date:'2026-12-02'},{id:'done',due_date:day,status:'done'},{id:'trash',due_date:day,deleted_at:'yes'},{id:'cancel',due_date:day,status:'cancelled'}],Relations:[{source_type:'task',source_id:'scheduled',target_type:'calendar_event',target_id:JSON.stringify({calendar_id:'primary',event_id:'event1'})}],agenda:{enabled:true,events:[{id:'event1',start:{date:day}}]}};
 assert.deepEqual(todayWork(s,day,zone).todos.map(t=>t.id),['start','due','scheduled','inbox']);
 assert.equal(todayWork({...s,Tasks:[]},day,zone).todos.length,0);
 assert.equal(todayWork({...s,agenda:{enabled:false,events:s.agenda.events}},day,zone).agenda.length,0);
});

test('agenda keeps other dates while free to-dos need no date or project; future linked work stays off daily checklist',()=>{
 const base={DailyFocus:[],Relations:[{source_type:'task',source_id:'future',target_type:'calendar_event',target_id:JSON.stringify({event_id:'tomorrow'})}],Tasks:[{id:'free',title:'Free',status:'todo'},{id:'categorized',title:'Category',area_id:'area',status:'todo'},{id:'future',title:'Future',project_id:'project',status:'todo'},{id:'later',title:'Later',start_date:'2026-12-04',status:'todo'},{id:'deleted',deleted_at:'yes'},{id:'done',status:'done'},{id:'cancelled',status:'cancelled'}],agenda:{enabled:true,events:[{id:'tomorrow',start:{date:'2026-12-04'}},{id:'today',start:{date:day}}]}};
 const work=todayWork(base,day,zone);assert.deepEqual(work.agenda.map(e=>e.id),['today','tomorrow']);assert.deepEqual(work.todos.map(t=>t.id),['categorized','free']);
 assert.equal(todayWork({...base,agenda:{enabled:false,events:base.agenda.events}},day,zone).agenda.length,0);
});

test('completed Today KPI uses local completion date and excludes reopened, deleted and malformed tasks',()=>{
 const tasks=[{status:'done',completed_at:'2026-12-02T16:00:00Z'},{status:'done',completed_at:'2026-12-03T15:59:59Z'},{status:'done',completed_at:'2026-12-03T16:00:00Z'},{status:'todo',completed_at:'2026-12-03T00:00:00Z'},{status:'done',deleted_at:'yes',completed_at:'2026-12-03T00:00:00Z'},{status:'done',completed_at:'invalid'},{status:'cancelled',completed_at:'2026-12-03T00:00:00Z'}];assert.equal(completedToday(tasks,day,zone),2);assert.equal(completedToday([],day,zone),0);
});
