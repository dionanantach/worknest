import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { inspectRecoverableWorkspace } from '../src/server/google/provision.mjs';
test('recovery refuses ambiguous sets, unowned files, marker/mime/parent mismatch and foreign System',async()=>{
 const workspace=randomUUID(),roles=['workspace-folder','attachments','database'];
 for(const fault of ['ambiguous','owner','marker','mime','parent','foreign-system']){
  const files=roles.map((role,i)=>({id:'synthetic-'+i,mimeType:role==='database'?'application/vnd.google-apps.spreadsheet':'application/vnd.google-apps.folder',ownedByMe:true,trashed:false,parents:i?['synthetic-0']:[],appProperties:{pw_app:'personal-workspace',pw_env:'local',pw_workspace:workspace,pw_role:role}}));
  if(fault==='owner')files[2].ownedByMe=false;if(fault==='marker')files[1].appProperties.pw_app='foreign';if(fault==='mime')files[0].mimeType='text/plain';if(fault==='parent')files[1].parents=['foreign'];
  const google={discoverEnvironment:async()=>fault==='ambiguous'?[...files,files[0]]:files,request:async(service,path,options)=>{assert.equal(options?.method??'GET','GET');if(service==='drive')return files.find(f=>path.startsWith('files/'+f.id));if(service==='sheets')return {valueRanges:[]};throw Error('UNEXPECTED');}};
  await assert.rejects(inspectRecoverableWorkspace(google,'issuer-subject-binding'),/SETUP_RECONCILIATION_REQUIRED|SCHEMA_REPAIR_REQUIRED/);
 }
});
test('no accessible app workspace is the only case that allows new setup',async()=>{
 assert.equal(await inspectRecoverableWorkspace({discoverEnvironment:async()=>[]},'binding'),null);
 assert.equal(await inspectRecoverableWorkspace({discoverEnvironment:async()=>[{appProperties:{pw_role:'upload'}}]},'binding'),null);
});
