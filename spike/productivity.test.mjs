import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { executeCommand,validateCoreState,coreTables } from '../src/server/workspace/domain.mjs';
import { greeting,weeklyRecap,weekRange,dateInZone } from '../src/lib/productivity.ts';
const empty=()=>Object.fromEntries([...coreTables,'Settings'].map(k=>[k,[]]));
const command=(table,action,id,expectedVersion,data={})=>({operationId:randomUUID(),table,action,id,expectedVersion,data});
const run=(s,c)=>executeCommand(s,c,'2026-11-30T00:00:00.000Z').state;
test('F01 greeting exact boundaries, workspace timezone and neutral/name fallback',()=>{
 for(const [time,period] of [['04:59','malam'],['05:00','pagi'],['10:59','pagi'],['11:00','siang'],['14:59','siang'],['15:00','sore'],['17:59','sore'],['18:00','malam']])assert.equal(greeting('2026-11-30T'+time+':00+08:00','Asia/Makassar'),'Selamat '+period);
 assert.equal(greeting('2026-11-30T21:00:00Z','Asia/Makassar'),'Selamat pagi');assert.equal(greeting('2026-11-30T21:00:00Z','UTC','  '),'Selamat malam');assert.equal(greeting('2026-11-30T21:00:00Z','UTC','Synthetic'),'Selamat malam, Synthetic');
 assert.equal(dateInZone('2026-12-31T16:00:00Z','Asia/Makassar'),'2027-01-01');
});
test('Notes logs links reflection limits, classifications, FK, unique-date and stale edits',()=>{
 let s=empty();const note=randomUUID(),log=randomUUID(),link=randomUUID(),reflection=randomUUID();
 s=run(s,command('Notes','create',note,0,{title:'Synthetic note',content:'<script>plain text</script>',is_pinned:true}));s=run(s,command('DailyLogs','create',log,0,{title:'Synthetic log',date:'2026-11-30',activity:'Learn',result:'Result'}));
 s=run(s,command('QuickLinks','create',link,0,{title:'Synthetic link',url:'https://example.com/',icon:'Globe',sort_order:2}));s=run(s,command('Reflections','create',reflection,0,{date:'2026-11-30',next_action:'A quiet next step'}));validateCoreState(s);
 for(const data of [{url:'javascript:alert(1)'},{url:'https://user:pass@example.com/'},{sort_order:-1}])assert.throws(()=>run(s,command('QuickLinks','update',link,1,data)));
 assert.throws(()=>run(s,command('Notes','update',note,1,{content:'x'.repeat(10001)})));assert.throws(()=>run(s,command('DailyLogs','update',log,1,{date:'2026-02-30'})));assert.throws(()=>run(s,command('Reflections','update',reflection,1,{next_action:'  '})),/REFLECTION_EMPTY/);
 assert.throws(()=>run(s,command('Reflections','create',randomUUID(),0,{date:'2026-11-30',obstacles:'Duplicate'})),/REFLECTION_EXISTS/);
 s=run(s,command('Notes','update',note,1,{content:'x'.repeat(10000)}));assert.throws(()=>run(s,command('Notes','update',note,1,{content:'stale'})),/CONFLICT/);
 const area=randomUUID(),other=randomUUID(),project=randomUUID();s=run(s,command('Areas','create',area,0,{name:'Synthetic learning'}));s=run(s,command('Areas','create',other,0,{name:'Synthetic personal'}));s=run(s,command('Projects','create',project,0,{name:'Synthetic classified project',area_id:area}));assert.throws(()=>run(s,command('Notes','create',randomUUID(),0,{title:'Wrong classification',project_id:project,area_id:other})),/PROJECT_AREA_MISMATCH/);const classified=randomUUID();s=run(s,command('Notes','create',classified,0,{title:'Classified note',project_id:project}));assert.equal(s.Notes.find(r=>r.id===classified).area_id,area);assert.throws(()=>run(s,command('Projects','delete',project,1)),/ARCHIVE_REQUIRED/);
 s=run(s,command('Relations','create',randomUUID(),0,{source_type:'daily_log',source_id:log,target_type:'note',target_id:note,relation_kind:'reference'}));
 assert.throws(()=>run(s,command('Relations','create',randomUUID(),0,{source_type:'daily_log',source_id:log,target_type:'task',target_id:randomUUID(),relation_kind:'reference'})),/REFERENCE_UNAVAILABLE/);
 s=run(s,command('Notes','delete',note,2));validateCoreState(s);s=run(s,command('Notes','restore',note,3));validateCoreState(s);
});
test('F07 recap Monday/Sunday year+local-midnight+DST boundaries, reopened/deleted excluded and focus deduplicated by slots',()=>{
 assert.deepEqual(weekRange('2027-01-01','monday'),{start:'2026-12-28',next:'2027-01-04',last:'2027-01-03'});assert.equal(weekRange('2027-01-03','sunday').start,'2027-01-03');
 const data={Tasks:[{id:'a',status:'done',completed_at:'2026-12-27T16:00:00Z'},{id:'b',status:'todo',completed_at:null},{id:'c',status:'done',completed_at:'2027-01-03T16:00:00Z'},{id:'d',status:'done',completed_at:'2026-12-30T00:00:00Z',deleted_at:'2026-12-31T00:00:00Z'}],DailyLogs:[{id:'l',date:'2026-12-28'}],Reflections:[{id:'r',date:'2027-01-03'}],DailyFocus:[{id:'f',date:'2026-12-29',task_id:'a'},{id:'f2',date:'2026-12-30',task_id:'b'}]};
 const recap=weeklyRecap(data,'2027-01-01','Asia/Makassar','monday');assert.deepEqual(recap.completed.map(t=>t.id),['a']);assert.equal(recap.logs.length,1);assert.equal(recap.reflections.length,1);assert.equal(recap.focusDone,1);assert.equal(recap.focusTotal,2);
 assert.equal(dateInZone('2026-11-01T05:30:00Z','America/New_York'),'2026-11-01');assert.equal(dateInZone('2026-11-01T06:30:00Z','America/New_York'),'2026-11-01');assert.equal(weeklyRecap({Tasks:[],DailyLogs:[],Reflections:[],DailyFocus:[]},'2026-11-01','America/New_York','sunday').completed.length,0);
});
