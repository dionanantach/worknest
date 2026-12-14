import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { mutateWorkspace } from '../src/server/workspace/service.mjs';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);let stage='init';
try{
 const pointers=await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`,p=pointers[0],google=new DevelopmentGoogleRepository(vault,p.binding),repository=new SheetsWorkspaceRepository(google,p,p.binding),context={vault,control,google,repository,binding:p.binding,pointer:p};const ids={};
 const command=(table,action,id,expectedVersion,data={})=>({operationId:randomUUID(),table,action,id,expectedVersion,data});
 const initial=await repository.read();let date='2031-01-01';while(initial.state.Reflections.some(r=>r.date===date))date=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
 for(const [table,data] of [['Notes',{title:'Synthetic persistent note',content:'=IMPORTXML("literal")\n<script>literal</script>',is_pinned:true}],['DailyLogs',{title:'Synthetic persistent log',date,activity:'Synthetic activity',result:'Synthetic result',learning:'Synthetic learning'}],['QuickLinks',{title:'Synthetic persistent HTTPS link',url:'https://example.com/synthetic',sort_order:3,icon:'Globe'}],['Reflections',{date,accomplishment:'Synthetic reflection'}]]){
  stage=table;const id=randomUUID();ids[table]=id;const c=command(table,'create',id,0,data);assert.equal((await mutateWorkspace({...context,command:c})).status,200);assert.equal((await mutateWorkspace({...context,command:c})).replayed,true);
 }
 stage='second-repository';const device=new SheetsWorkspaceRepository(new DevelopmentGoogleRepository(vault,p.binding),p,p.binding),snapshot=await device.read();for(const [table,id] of Object.entries(ids))assert.equal(snapshot.state[table].filter(r=>r.id===id).length,1);
 assert.equal(snapshot.state.Notes.find(r=>r.id===ids.Notes).content,'=IMPORTXML("literal")\n<script>literal</script>');
 stage='conflict';assert.equal((await mutateWorkspace({...context,command:command('Notes','update',ids.Notes,1,{content:'Synthetic second-device edit'})})).status,200);await assert.rejects(mutateWorkspace({...context,command:command('Notes','update',ids.Notes,1,{content:'stale'})}),e=>e.code==='CONFLICT');
 stage='reflection-unique';await assert.rejects(mutateWorkspace({...context,command:command('Reflections','create',randomUUID(),0,{date,next_action:'duplicate'})}),e=>e.code==='REFLECTION_EXISTS');
 stage='relations';assert.equal((await mutateWorkspace({...context,command:command('Relations','create',randomUUID(),0,{source_type:'daily_log',source_id:ids.DailyLogs,target_type:'note',target_id:ids.Notes,relation_kind:'reference'})})).status,200);
 stage='trash-restore';for(const table of ['Notes','DailyLogs','QuickLinks','Reflections']){const version=table==='Notes'?2:1;assert.equal((await mutateWorkspace({...context,command:command(table,'delete',ids[table],version)})).status,200);assert.equal((await mutateWorkspace({...context,command:command(table,'restore',ids[table],version+1)})).status,200);}
 stage='other-account';const other=await new SheetsWorkspaceRepository(new DevelopmentGoogleRepository(vault,pointers[1].binding),pointers[1],pointers[1].binding).read();for(const [table,id] of Object.entries(ids))assert.equal(other.state[table].some(r=>r.id===id),false);
 writeFileSync('docs/evidence/05-google-productivity-live.json',JSON.stringify({status:'PASS_REAL_GOOGLE_PRODUCTIVITY',accounts:2,tables:['Notes','DailyLogs','QuickLinks','Reflections'],createReplayAndSecondRepositoryPersistence:true,literalFormulaAndHtmlPreserved:true,staleVersion409:true,oneReflectionPerDate409:true,logNoteRelation:true,softDeleteRestoreAllTables:true,otherAccountIsolation:true,counts:google.counts,credentialsInEvidence:false},null,2));console.log('PASS: actual Sheets Notes/logs/links/reflections create/replay/read/stale-conflict/unique-date/relations/delete/restore/two-account isolation.');
}catch(error){console.log('FAIL: productivity stage',stage,'safe code',error.code??'DEPENDENCY');process.exitCode=1;}
