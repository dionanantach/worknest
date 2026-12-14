// Explicitly creates and soft-deletes only two new synthetic Notes. No existing entity is edited.
import {NeonVault} from '../src/server/control/neon-vault.mjs';
import {NeonControlStore} from '../src/server/control/neon-store.mjs';
import {DevelopmentGoogleRepository} from '../src/server/google/development-repository.mjs';
import {SheetsWorkspaceRepository} from '../src/server/workspace/sheets.mjs';
import {mutateWorkspace} from '../src/server/workspace/service.mjs';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL),path='.local-control/ui-bulk-delete-check.json';let stage='setup';
try{
 const binding=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures.find(f=>f.calendarGranted).binding,pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding} AND stage='ready' AND environment='local'`)[0];assert.ok(pointer);
 const fixture=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{binding,ids:[randomUUID(),randomUUID()],createOps:[randomUUID(),randomUUID()],batchOp:randomUUID()};assert.equal(fixture.binding,binding);writeFileSync(path,JSON.stringify(fixture),{mode:0o600});
 const google=new DevelopmentGoogleRepository(vault,binding),repository=new SheetsWorkspaceRepository(google,pointer,binding),context={vault,control,binding,pointer,repository};
 for(let i=0;i<2;i++){stage='create-synthetic';const result=await mutateWorkspace({...context,command:{operationId:fixture.createOps[i],table:'Notes',action:'create',id:fixture.ids[i],expectedVersion:0,data:{title:'UI SYNTHETIC batch deletion check '+i,content:'Synthetic verification fixture only.'}}});assert.equal(result.status,200);}
 stage='batch';const command={operationId:fixture.batchOp,table:'Notes',action:'delete_many',id:fixture.batchOp,expectedVersion:0,data:{items:fixture.ids.map(id=>({id,expectedVersion:1}))}},before={...google.counts},started=performance.now(),result=await mutateWorkspace({...context,command}),elapsedMs=performance.now()-started;assert.equal(result.status,200);assert.equal(result.replayed,undefined);const counts={reads:google.counts.reads-before.reads,writes:google.counts.writes-before.writes};assert.equal(counts.reads,2);assert.equal(counts.writes,1);
 stage='readback';const state=(await repository.read()).state;assert.ok(fixture.ids.every(id=>state.Notes.some(r=>r.id===id&&r.deleted_at&&r.last_operation_id===fixture.batchOp&&r.version===2)));
 stage='replay';const writes=google.counts.writes,replay=await mutateWorkspace({...context,command});assert.equal(replay.replayed,true);assert.equal(google.counts.writes,writes);
 writeFileSync('docs/evidence/bulk-delete-google.json',JSON.stringify({status:'PASS',createdSyntheticNotes:2,softDeletedOnlyNewFixtures:2,modifiedExistingEntities:0,batchGoogleRequests:counts,elapsedMs:Math.round(elapsedMs),samples:1,replayAdditionalWrites:0,calendarAndDriveFileWrites:0},null,2));console.log('PASS: two new synthetic Notes soft-deleted in one Sheets batch, readback and zero-write replay verified.');
}catch(error){console.log('FAIL',stage,error.code??'CHECK_FAILED');process.exitCode=1;}finally{vault.close();}
