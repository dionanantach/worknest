import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { csvCell,exportZip,validateExportZip,createWorkspaceExport } from '../src/server/account/export.mjs';
import { coreTables,executeCommand } from '../src/server/workspace/domain.mjs';
const empty=()=>({state:{...Object.fromEntries(coreTables.map(k=>[k,[]])),Settings:[{key:'timezone',value_json:'"UTC"',version:1,last_operation_id:randomUUID(),updated_at:new Date().toISOString()}]}});
test('export ZIP roundtrip counts/schema/plaintext without control-plane, CSV injection and unicode/multiline',()=>{
 const snapshot=empty(),id=randomUUID();snapshot.state=executeCommand(snapshot.state,{operationId:randomUUID(),table:'Notes',action:'create',id,expectedVersion:0,data:{title:'=literal',content:'Unicode café 日本語\n"quoted"'}}).state;
 const result=exportZip(snapshot,{workspace:randomUUID(),sheet:'secret-pointer',binding:'secret-owner'}),decoded=validateExportZip(result.bytes);assert.equal(decoded.manifest.counts.Notes,1);assert.equal(decoded.workspace.data.Notes[0].content,'Unicode café 日本語\n"quoted"');assert.equal(JSON.stringify(decoded.workspace).includes('secret-'),false);assert.ok(new TextDecoder().decode(decoded.files['csv/Notes.csv']).includes("'="));
 snapshot.state.Notes[0]['Synthetic extra']='\u200b=SUM(1,2)';const custom=validateExportZip(exportZip(snapshot,{workspace:randomUUID()}).bytes);assert.ok(custom.manifest.columns.Notes.includes('Synthetic extra'));assert.equal(custom.workspace.data.Notes[0]['Synthetic extra'],'\u200b=SUM(1,2)');assert.ok(new TextDecoder().decode(custom.files['csv/Notes.csv']).includes("'\u200b=SUM(1,2)"));
 for(const v of ['=SUM(A1)',' +cmd','\t@cmd','\n-CMD','\ufeff=cmd','\u200b+cmd','\u2060=cmd'])assert.ok(csvCell(v).startsWith('"\''));assert.equal(csvCell('plain "x"'),'"plain ""x"""');
});
test('export barrier drains through same claim and refuses changing manual snapshots; never persists archive',async()=>{
 const snapshot=empty(),finishes=[],control={claim:async()=>({status:'claimed',capability:'synthetic'}),finishKnownTerminal:async(...args)=>finishes.push(args)},context={binding:'synthetic',pointer:{workspace:randomUUID()},control,repository:{read:async()=>structuredClone(snapshot)}};assert.equal((await createWorkspaceExport(context,{operationId:randomUUID(),expectedVersion:1})).status,200);assert.equal(finishes.length,1);
 let counter=0;context.repository.read=async()=>({...structuredClone(snapshot),state:{...structuredClone(snapshot.state),_System:[{updated_at:counter++}]}});await assert.rejects(createWorkspaceExport(context,{operationId:randomUUID(),expectedVersion:1}),e=>e.code==='MANUAL_EDIT_CONFLICT');assert.equal(finishes.length,2);
});
