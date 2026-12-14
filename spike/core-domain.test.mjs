import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { executeCommand,validateCoreState,projectProgress } from '../src/server/workspace/domain.mjs';
const empty=()=>({Areas:[],Projects:[],Tasks:[],Subtasks:[],DailyFocus:[],Documents:[],Relations:[],Notes:[],DailyLogs:[],QuickLinks:[],Reflections:[],Settings:[]});
const command=(table,action,id,expectedVersion,data={})=>({operationId:randomUUID(),table,action,id,expectedVersion,data});
const run=(s,c)=>executeCommand(s,c,'2026-11-30T00:00:00.000Z').state;
test('core optional classification/completion/reopen/conflict/subtasks/delete/restore and derived progress',()=>{
 let s=empty();const id=randomUUID(),sub=randomUUID(),focus=randomUUID();
 s=run(s,command('Tasks','create',id,0,{title:'Synthetic task'}));assert.equal(s.Tasks[0].project_id,null);assert.equal(s.Tasks[0].due_date,null);s.Tasks[0].user_added_column='preserve synthetic original';validateCoreState(s);
 assert.throws(()=>run(s,command('Tasks','update',id,0,{title:'stale'})),/CONFLICT/);
 s=run(s,command('Subtasks','create',sub,0,{task_id:id,title:'Synthetic step',is_completed:true}));assert.equal(s.Tasks[0].status,'todo');
 s=run(s,command('DailyFocus','create',focus,0,{date:'2026-11-30',task_id:id}));
 s=run(s,command('Tasks','update',id,1,{status:'done'}));assert.equal(s.Tasks[0].completed_at,'2026-11-30T00:00:00.000Z');
 s=run(s,command('Tasks','update',id,2,{status:'todo'}));assert.equal(s.Tasks[0].completed_at,null);
 s=run(s,command('Tasks','delete',id,3));assert.ok(s.Subtasks[0].deleted_at);assert.ok(s.DailyFocus[0].deleted_at);
 s=run(s,command('Tasks','restore',id,4));assert.equal(s.Subtasks[0].deleted_at,null);assert.ok(s.DailyFocus[0].deleted_at);validateCoreState(s);
 assert.deepEqual(projectProgress(s.Tasks,randomUUID()),{done:0,total:0});
});
test('area/project FK constraints and focus includes done slots/reorder versions',()=>{
 let s=empty();const area=randomUUID(),other=randomUUID(),project=randomUUID();
 s=run(s,command('Areas','create',area,0,{name:'Synthetic area'}));s=run(s,command('Areas','create',other,0,{name:'Other area'}));
 s=run(s,command('Projects','create',project,0,{name:'Synthetic project',area_id:area}));
 assert.throws(()=>run(s,command('Tasks','create',randomUUID(),0,{title:'bad',project_id:project,area_id:other})),/PROJECT_AREA_MISMATCH/);
 for(let n=0;n<4;n++){const id=randomUUID();s=run(s,command('Tasks','create',id,0,{title:'Synthetic '+n,project_id:project,status:n===0?'done':'todo'}));if(n<3)s=run(s,command('DailyFocus','create',randomUUID(),0,{date:'2026-11-30',task_id:id}));else assert.throws(()=>run(s,command('DailyFocus','create',randomUUID(),0,{date:'2026-11-30',task_id:id})),/VALIDATION|FOCUS_CAPACITY/);}
 assert.throws(()=>run(s,command('Projects','update',project,1,{area_id:other})),/PROJECT_AREA_HAS_TASKS/);
 assert.throws(()=>run(s,command('Areas','delete',area,1)),/ARCHIVE_REQUIRED/);
 const ids=s.DailyFocus.map(f=>f.id).reverse(),versions=Object.fromEntries(s.DailyFocus.map(f=>[f.id,f.version]));
 s=run(s,command('DailyFocus','reorder',randomUUID(),0,{date:'2026-11-30',ids,versions}));assert.equal(s.DailyFocus.find(f=>f.id===ids[0]).sort_order,0);validateCoreState(s);
 assert.throws(()=>run(s,command('DailyFocus','reorder',randomUUID(),0,{date:'2026-11-30',ids,versions})),/CONFLICT/);
});
test('literal formula-like text preserved and invalid dates/types/fields rejected',()=>{
 const s=empty(),id=randomUUID();assert.equal(run(s,command('Tasks','create',id,0,{title:'=IMPORTXML("https://example.invalid")'})).Tasks[0].title,'=IMPORTXML("https://example.invalid")');
 for(const data of [{title:'x',due_date:'2026-02-30'},{title:'x',priority:'urgent'},{title:'x',sort_order:'1'},{title:'x',access_token:'bad'}])assert.throws(()=>run(s,command('Tasks','create',id,0,data)));
});
