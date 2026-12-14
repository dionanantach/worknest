import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { provisionWorkspace,inspectWorkspace } from '../src/server/google/provision.mjs';
import { headers,mapHeaders,buildIdIndex,literalCell } from '../src/server/schema.ts';
import { randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
try{
 const pointers=await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;assert.equal(pointers.length,2);
 const traces=[];
 for(const pointer of pointers){
   const google=new DevelopmentGoogleRepository(vault,pointer.binding);
   await inspectWorkspace(google,pointer,pointer.binding);
   const before=google.counts.writes;
   const results=await Promise.all([provisionWorkspace(vault,control,google,pointer.binding),provisionWorkspace(vault,control,google,pointer.binding)]);
   assert.ok(results.every(r=>r.status==='ready'));assert.equal(google.counts.writes,before);
   // Fill only missing default settings in the known synthetic fixture, preserving all existing rows.
   const setting=await google.request('sheets',`spreadsheets/${pointer.sheet}/values/${encodeURIComponent('Settings!A2:E')}`);
   if(!setting.values?.length){
     const operation=randomUUID(),lane='workspace:'+pointer.binding,hash=createHash('sha256').update('synthetic-settings-defaults').digest('hex');
     const claim=await control.claim(lane,operation,hash);assert.equal(claim.status,'claimed');await control.submitted(lane,operation,claim.capability);
     const schema=await google.request('sheets',`spreadsheets/${pointer.sheet}?fields=sheets(properties(sheetId,title))`),sheetId=schema.sheets.find(s=>s.properties.title==='Settings').properties.sheetId;
     const defaults={workspace_name:'My Workspace',locale:'id-ID',timezone:'Asia/Makassar',week_start:'monday',appearance:'system',accent_preset:'terracotta',calendar_enabled:false,calendar_id:null};
     await google.request('sheets',`spreadsheets/${pointer.sheet}:batchUpdate`,{method:'POST',body:{requests:[{updateCells:{start:{sheetId,rowIndex:1,columnIndex:0},rows:Object.entries(defaults).map(([key,value])=>({values:[key,JSON.stringify(value),new Date().toISOString(),1,operation].map(literalCell)})),fields:'userEnteredValue'}}]}});
     const confirmed=await google.request('sheets',`spreadsheets/${pointer.sheet}/values/${encodeURIComponent('Settings!A2:E')}`);assert.equal(confirmed.values.length,8);
     await control.finishKnownTerminal(lane,operation,claim.capability);
   }
   traces.push({parallelExistingSetup:'ready',duplicateCreates:0,counts:google.counts});
 }
 for(const [tab,columns] of Object.entries(headers)){
   assert.equal(mapHeaders(tab,[...columns].reverse()).size,columns.length);
   assert.throws(()=>mapHeaders(tab,columns.slice(1)));assert.throws(()=>mapHeaders(tab,[...columns,columns[0]]));
 }
 const id=randomUUID();assert.throws(()=>buildIdIndex([{id,version:1},{id,version:2}]));
 writeFileSync('docs/evidence/02-workspace-validation.json',JSON.stringify({status:'PASS_LIVE_EXISTING_WORKSPACE_VALIDATION_SUBSET',accounts:2,identityProvenanceAndSystemValidated:true,all14HeadersValidated:true,parallelReadySetupCreates:0,missingSyntheticDefaultsInitialized:true,headerReorderMissingDuplicateTests:'actual parser with synthetic arrays',duplicateUuidRejected:true,traces,remaining:'Fresh parallel provisioning with actual provider fault stages; discovery rename/trash/permissions and pagination fault tests'},null,2));
 console.log('PASS: actual Google workspace provenance, identity, 14 headers, parallel repeated setup, and default settings; schema corruption parser tests.');
}catch(error){const safe=['WORKSPACE_TRASHED','WORKSPACE_BINDING_MISMATCH','SCHEMA_REPAIR_REQUIRED','RECONNECT_REQUIRED','ERR_ASSERTION'];console.log('FAIL: workspace validation',safe.includes(error.message)?error.message:safe.includes(error.code)?error.code:'DEPENDENCY_OR_UNKNOWN', 'at',String(error.stack).split('\n').find(line=>line.includes('neon-workspace-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'inspector');process.exitCode=1;}
