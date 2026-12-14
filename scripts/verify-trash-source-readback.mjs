import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { provisionWorkspace } from '../src/server/google/provision.mjs';
import { headers } from '../src/server/schema.ts';
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),hash=x=>createHash('sha256').update(x).digest('hex');let stage='init';
try{
 const f=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures.find(f=>!f.calendarGranted),google=new DevelopmentGoogleRepository(v,f.binding);assert.ok(await v.credential(f.binding));
 stage='actual-trash';const db=await google.request('drive',`files/${f.pointer.sheet}?fields=id,trashed,appProperties`);assert.equal(db.trashed,true);assert.ok(!db.appProperties?.pw_app);
 stage='source-hash';assert.equal((await google.request('drive',`files/${f.source.id}?fields=trashed`)).trashed,false);const bytes=await google.request('drive',`files/${f.source.id}?alt=media`,{responseType:'bytes'});assert.equal(hash(bytes),f.source.hash);
 for(const id of [f.pointer.folder,f.pointer.attachments])assert.equal((await google.request('drive',`files/${id}?fields=trashed`)).trashed,false);
 stage='restore-exact-test-database';await google.request('drive',`files/${f.pointer.sheet}?fields=id,trashed`,{method:'PATCH',body:{trashed:false}});assert.equal((await google.request('drive',`files/${f.pointer.sheet}?fields=trashed`)).trashed,false);
 const q=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});for(const tab of Object.keys(headers))q.append('ranges',`'${tab}'`);const cells=await google.request('sheets',`spreadsheets/${f.pointer.sheet}/values:batchGet?${q}`);assert.ok(cells.valueRanges.every(r=>!r.values?.some(row=>row.some(value=>value!==''&&value!==null))));
 const spike=await google.request('sheets',`spreadsheets/${f.pointer.sheet}/values/_Spike!A1:Z100`);assert.equal(hash(JSON.stringify(spike.values??[])),f.spikeHash);
 stage='new-empty-development-workspace';assert.equal((await provisionWorkspace(v,new NeonControlStore(process.env.CONTROL_DATABASE_URL),google,f.binding)).status,'ready');const p=(await v.sql`SELECT workspace FROM pw_control.bindings WHERE binding=${f.binding}`)[0];assert.notEqual(p.workspace,f.pointer.workspace);
 writeFileSync('docs/evidence/06-delete-trash-source-live.json',JSON.stringify({status:'PASS_ACTUAL_GOOGLE_POST_REAUTHORIZE_TRASH_AND_SOURCE',databaseTrashTrueReadIndependently:true,originalUploadNotTrashedAndExactBytes:true,foldersNotTrashed:true,onlyExactSyntheticDatabaseRestoredForInspection:true,allManagedTabsBlank:Object.keys(headers).length,unknownSpikeHashPreserved:true,detachedOldDatabaseNotReadopted:true,newEmptyDevelopmentWorkspaceReady:true,counts:google.counts},null,2));console.log('PASS: real post-consent Trash/source verification, exact DB restored for blank/spike-hash check, fresh empty dev workspace provisioned without adopting detached DB.');
}catch(e){console.log('FAIL: trash source stage',stage,'safe code',e.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY');process.exitCode=1;}
