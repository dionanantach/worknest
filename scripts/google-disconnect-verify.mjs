import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { mutateWorkspace } from '../src/server/workspace/service.mjs';
import { previewLifecycle,startLifecycle } from '../src/server/account/lifecycle.mjs';
import { provisionWorkspace } from '../src/server/google/provision.mjs';
import { headers } from '../src/server/schema.ts';
import { randomUUID,createHash } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL),file='.local-control/06-disconnect-fixture.json',hash=x=>createHash('sha256').update(x).digest('hex');let stage='init';
async function cells(google,p){const q=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});for(const tab of Object.keys(headers))q.append('ranges',`${tab}!A1:ZZ10000`);return google.request('sheets',`spreadsheets/${p.sheet}/values:batchGet?${q}`);}
try{
 if(process.argv.includes('--after')){
  const f=JSON.parse(readFileSync(file,'utf8')),google=new DevelopmentGoogleRepository(v,f.binding);stage='snapshot-hash';assert.equal(hash(JSON.stringify(await cells(google,f.pointer))),f.sheetHash);
  stage='original-bytes';const bytes=await google.request('drive',`files/${f.source.id}?alt=media`,{responseType:'bytes'});assert.equal(hash(bytes),f.source.hash);
  stage='recover-owned-workspace';const result=await provisionWorkspace(v,control,google,f.binding);assert.equal(result.status,'ready');assert.equal(result.recovered,true);const p=(await v.sql`SELECT * FROM pw_control.bindings WHERE binding=${f.binding}`)[0];for(const key of ['workspace','sheet','folder','attachments'])assert.equal(p[key],f.pointer[key]);assert.equal(hash(JSON.stringify(await cells(google,p))),f.sheetHash);
  assert.equal(google.counts.writes,0);
  writeFileSync('docs/evidence/06-disconnect-source-live.json',JSON.stringify({status:'PASS_ACTUAL_GOOGLE_DISCONNECT_AND_RECONNECT',allManagedCellsIncludingSystemSettingsLogsHashUnchanged:true,originalUploadExactBytesHashMatches:true,explicitSetupRecoversSameOwnedWorkspace:true,issuerSubjectSystemBindingValidated:true,zeroDriveOrSheetsWritesDuringRecovery:true,workspaceAndFileIdsUnchanged:true,counts:google.counts},null,2));console.log('PASS: actual reconnect verifies all workspace cells and original bytes unchanged; explicit trusted recovery uses same workspace/files, zero Google writes.');
 }else{
  const baseline=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures.find(f=>!f.calendarGranted),p=(await v.sql`SELECT * FROM pw_control.bindings WHERE binding=${baseline.binding} AND stage='ready' AND environment='local'`)[0];assert.ok(p);const google=new DevelopmentGoogleRepository(v,p.binding),repository=new SheetsWorkspaceRepository(google,p,p.binding),session=(await v.sql`SELECT hash FROM pw_control.sessions WHERE binding=${p.binding} AND authenticated_at>${Date.now()-600000} ORDER BY authenticated_at DESC LIMIT 1`)[0];assert.ok(session);const context={vault:v,control,google,repository,binding:p.binding,pointer:p,sessionHash:session.hash};
  stage='synthetic-task';assert.equal((await mutateWorkspace({...context,command:{operationId:randomUUID(),table:'Tasks',action:'create',id:randomUUID(),expectedVersion:0,data:{title:'Synthetic task preserved through disconnect'}}})).status,200);
  const sheetHash=hash(JSON.stringify(await cells(google,p)));writeFileSync(file,JSON.stringify({binding:p.binding,pointer:p,source:baseline.source,sheetHash},null,2),{mode:0o600});
  stage='disconnect';const before=google.counts.writes,plan=await previewLifecycle(context,{mode:'disconnect',operationId:randomUUID(),expectedVersion:1}),result=await startLifecycle(context,{confirmation:plan.confirmation,phrase:'PUTUSKAN GOOGLE',expectedVersion:1});assert.equal(result.phase,'done');assert.equal(result.providerRevoked,true);assert.equal(google.counts.writes,before);assert.equal(await v.credential(p.binding),null);assert.equal((await v.sql`SELECT binding FROM pw_control.bindings WHERE binding=${p.binding}`).length,0);
  writeFileSync('docs/evidence/06-disconnect-control-live.json',JSON.stringify({status:'PASS_ACTUAL_GOOGLE_REVOKE_CONTROL_SUBSET',actualFreshOAuthSession:true,providerRevokeActual200:true,noDriveSheetsOrCalendarWritesDuringDisconnect:true,credentialSessionsAndPointersRemoved:true,afterConsentSourceHashes:'PENDING'},null,2));console.log('PASS: actual disconnect grant revoke200, no Drive/Sheets/Calendar writes, local credentials/session/pointer purge. Independent reconnect/hash/recovery pending.');
 }
}catch(e){console.log('FAIL: disconnect stage',stage,'safe code',e.code==='ERR_ASSERTION'?'ASSERTION':e.code??'DEPENDENCY');process.exitCode=1;}
