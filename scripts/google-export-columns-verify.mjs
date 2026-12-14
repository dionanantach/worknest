import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { mutateWorkspace,requestHash } from '../src/server/workspace/service.mjs';
import { createWorkspaceExport,validateExportZip } from '../src/server/account/export.mjs';
import { literalCell } from '../src/server/schema.ts';
import { randomUUID } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);let stage='init';
try{
 const f=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures[0],p=(await v.sql`SELECT * FROM pw_control.bindings WHERE binding=${f.binding} AND stage='ready' AND environment='local'`)[0],google=new DevelopmentGoogleRepository(v,p.binding),repository=new SheetsWorkspaceRepository(google,p,p.binding),context={vault:v,control,google,repository,binding:p.binding,pointer:p};
 const manual=action=>mutateWorkspace({...context,command:{operationId:randomUUID(),table:'Workspace',action,id:p.workspace,expectedVersion:1,data:{}}});
 stage='pause';assert.equal((await manual('pause')).status,200);
 stage='synthetic-extra-column';const snapshot=await repository.read(),title='Synthetic export extra',value='\u200b=SUM(1,2)',col=snapshot.mapping.Notes.get(title)??snapshot.mapping.Notes.size,index=snapshot.positions.Notes.get(snapshot.state.Notes.find(r=>!r.deleted_at).id),operation=randomUUID(),lane='workspace:'+p.binding,claim=await control.claim(lane,operation,requestHash({kind:'export-column-fixture',col,index}));assert.equal(claim.status,'claimed');const requests=[[0,title],[index,value]].map(([rowIndex,text])=>({updateCells:{start:{sheetId:snapshot.sheetIds.Notes,rowIndex,columnIndex:col},rows:[{values:[literalCell(text)]}],fields:'userEnteredValue'}}));await control.submitted(lane,operation,claim.capability);await google.request('sheets',`spreadsheets/${p.sheet}:batchUpdate`,{method:'POST',body:{requests}});await control.finishKnownTerminal(lane,operation,claim.capability);
 stage='resume-validate';assert.equal((await manual('resume')).status,200);
 stage='export-roundtrip';const exported=await createWorkspaceExport(context,{operationId:randomUUID(),expectedVersion:1});assert.equal(exported.status,200);const decoded=validateExportZip(exported.bytes);assert.ok(decoded.manifest.columns.Notes.includes(title));assert.ok(decoded.workspace.data.Notes.some(r=>r[title]===value));assert.ok(new TextDecoder().decode(decoded.files['csv/Notes.csv']).includes("'"+value));
 writeFileSync('docs/evidence/06-export-columns-google-live.json',JSON.stringify({status:'PASS_ACTUAL_GOOGLE_EXPORT_USER_COLUMN',manualPauseAndValidatedResume:true,syntheticExtraColumnPreservedInSheets:true,manifestIncludesUnknownManagedColumn:true,jsonPreservesOriginalUnicodeFormulaLikeString:true,csvPrefixesFormulaLikeString:true,archiveNotPersisted:true,counts:google.counts},null,2));console.log('PASS: actual Google extra managed-column export, original JSON string and safe CSV after controlled pause/resume.');
}catch(e){console.log('FAIL: export columns stage',stage,'safe code',e.code==='ERR_ASSERTION'?'ASSERTION':e.code??'DEPENDENCY');process.exitCode=1;}
