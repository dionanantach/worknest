import { randomUUID,createHash } from 'node:crypto';
import { headers,mapHeaders,literalCell,validateUuid } from '../schema.ts';
import { SheetsWorkspaceRepository } from '../workspace/sheets.mjs';
export async function inspectRecoverableWorkspace(google,binding,environment='local'){
 const candidates=(await google.discoverEnvironment(environment)).filter(file=>file.appProperties?.pw_role!=='upload');
 if(!candidates.length)return null;
 const roles=['workspace-folder','attachments','database'];
 if(candidates.length!==3||roles.some(role=>candidates.filter(f=>f.appProperties?.pw_role===role).length!==1))throw Error('SETUP_RECONCILIATION_REQUIRED');
 const files={};for(const role of roles){const candidate=candidates.find(f=>f.appProperties.pw_role===role);const file=await google.request('drive',`files/${candidate.id}?fields=id,mimeType,trashed,ownedByMe,parents,appProperties`);if(!file.ownedByMe||file.trashed||file.appProperties?.pw_app!=='personal-workspace'||file.appProperties?.pw_env!==environment||file.appProperties?.pw_role!==role||file.mimeType!==(role==='database'?'application/vnd.google-apps.spreadsheet':'application/vnd.google-apps.folder'))throw Error('SETUP_RECONCILIATION_REQUIRED');files[role]=file;}
 const folder=files['workspace-folder'],attachments=files.attachments,database=files.database,workspace=folder.appProperties.pw_workspace;
 if(!validateUuid(workspace)||[attachments,database].some(f=>f.appProperties.pw_workspace!==workspace||!f.parents?.includes(folder.id)))throw Error('SETUP_RECONCILIATION_REQUIRED');
 const pointer={workspace,folder:folder.id,attachments:attachments.id,sheet:database.id,environment};
 await inspectWorkspace(google,pointer,binding);await new SheetsWorkspaceRepository(google,pointer,binding).read();return pointer;
}
// No TTL takeover. A crashed/ambiguous step stays frozen for explicit reconciliation.
export async function inspectWorkspace(google,pointer,binding){
  const file=await google.request('drive',`files/${pointer.sheet}?fields=id,mimeType,trashed,appProperties`);
  if(file.trashed)throw Error('WORKSPACE_TRASHED');
  if(file.mimeType!=='application/vnd.google-apps.spreadsheet'||file.appProperties?.pw_workspace!==pointer.workspace||file.appProperties?.pw_role!=='database'||file.appProperties?.pw_env!==pointer.environment)throw Error('WORKSPACE_BINDING_MISMATCH');
  const ranges=Object.keys(headers).map(t=>`${t}!1:2`);
  const query=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});for(const range of ranges)query.append('ranges',range);
  const data=await google.request('sheets',`spreadsheets/${pointer.sheet}/values:batchGet?${query}`);
  const mappings={};for(const [i,title] of Object.keys(headers).entries())mappings[title]=mapHeaders(title,data.valueRanges?.[i]?.values?.[0]??[]);
  const system=data.valueRanges[0].values?.[1]??[],get=key=>system[mappings._System.get(key)];
  if(get('workspace_id')!==pointer.workspace||get('owner_binding')!==binding||get('schema_version')!==1||get('environment')!==pointer.environment||get('setup_state')!=='ready')throw Error('SCHEMA_REPAIR_REQUIRED');
  return {data,mappings};
}
function stepId(setup,step,revision){
  const hex=createHash('sha256').update(JSON.stringify([setup,step,revision])).digest('hex');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
}
async function initializeSchema(google,pointer,binding,operation){
  const metadata=await google.request('sheets',`spreadsheets/${pointer.sheet}?fields=sheets(properties(sheetId,title))`);
  const existing=new Map(metadata.sheets.map(s=>[s.properties.title,s.properties.sheetId]));
  const managed=Object.keys(headers).filter(title=>existing.has(title)),mapped={};
  const query=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});
  for(const title of managed)query.append('ranges',title==='Settings'?'Settings!A1:ZZ1001':`${title}!1:2`);
  const values=managed.length?(await google.request('sheets',`spreadsheets/${pointer.sheet}/values:batchGet?${query}`)).valueRanges:[];
  for(const [index,title] of managed.entries())mapped[title]={map:mapHeaders(title,values[index]?.values?.[0]??[]),rows:values[index]?.values??[]};
  const system=mapped._System;
  if(system?.rows[1]){
    const row=system.rows[1],get=key=>row[system.map.get(key)];
    if(get('workspace_id')!==pointer.workspace||get('owner_binding')!==binding||get('schema_version')!==1)throw Error('SCHEMA_REPAIR_REQUIRED');
  }
  let nextId=Math.max(99,...metadata.sheets.map(s=>s.properties.sheetId))+1;
  const requests=[],ids={};
  for(const [title,columns] of Object.entries(headers)){
    if(existing.has(title)){ids[title]=existing.get(title);continue;}
    ids[title]=nextId++;requests.push({addSheet:{properties:{sheetId:ids[title],title,gridProperties:{frozenRowCount:1}}}});
    requests.push({updateCells:{start:{sheetId:ids[title],rowIndex:0,columnIndex:0},rows:[{values:columns.map(literalCell)}],fields:'userEnteredValue'}});
  }
  const now=new Date().toISOString(),systemValues={workspace_id:pointer.workspace,schema_version:1,app_namespace:'personal-workspace',environment:pointer.environment,created_at:system?.rows[1]?.[system.map.get('created_at')]??now,updated_at:now,owner_binding:binding,setup_state:'ready',migration_id:null,last_operation_id:operation};
  // Write known System columns individually when columns were reordered, preserving unknown columns.
  const systemMap=system?.map??new Map(headers._System.map((key,index)=>[key,index]));
  for(const [key,value] of Object.entries(systemValues))requests.push({updateCells:{start:{sheetId:ids._System,rowIndex:1,columnIndex:systemMap.get(key)},rows:[{values:[literalCell(value)]}],fields:'userEnteredValue'}});
  const defaults={workspace_name:'My Workspace',locale:'id-ID',timezone:'Asia/Makassar',week_start:'monday',appearance:'system',accent_preset:'worknest',calendar_enabled:false,calendar_id:null};
  const settings=mapped.Settings,rows=settings?.rows.slice(1)??[],keyIndex=settings?.map.get('key')??0;
  const keys=rows.map(row=>row[keyIndex]);if(rows.length>=1000||keys.some(key=>typeof key!=='string')||new Set(keys).size!==keys.length)throw Error('SCHEMA_REPAIR_REQUIRED');
  const settingMap=settings?.map??new Map(headers.Settings.map((key,index)=>[key,index]));let rowIndex=rows.length+1;
  for(const [key,value] of Object.entries(defaults)){
    if(keys.includes(key))continue;
    for(const [column,cell] of Object.entries({key,value_json:JSON.stringify(value),updated_at:now,version:1,last_operation_id:operation}))requests.push({updateCells:{start:{sheetId:ids.Settings,rowIndex,columnIndex:settingMap.get(column)},rows:[{values:[literalCell(cell)]}],fields:'userEnteredValue'}});
    rowIndex++;
  }
  await google.request('sheets',`spreadsheets/${pointer.sheet}:batchUpdate`,{method:'POST',body:{requests}});
}
export async function provisionWorkspace(vault,control,google,binding,{afterStep}={}){
  const credential=await vault.credential(binding);if(!credential)throw Error('RECONNECT_REQUIRED');
  await vault.sql`INSERT INTO pw_control.bindings(binding,operation,workspace,stage,environment) VALUES(${binding},${randomUUID()},${randomUUID()},'uninitialized','local') ON CONFLICT DO NOTHING`;
  const load=async()=>(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding}`)[0];
  let pointer=await load();
  if(pointer.stage==='ready'){await inspectWorkspace(google,pointer,binding);return {status:'ready'};}
  const lane='setup:'+binding;
  // Explicit setup may recover exactly one intact, owned workspace after disconnect.
  // Names/email never establish identity; System must match issuer+subject binding.
  if(pointer.stage==='uninitialized'&&!pointer.folder&&!pointer.sheet){
   const op=stepId(pointer.operation,'recover',credential.revision),claim=await control.claim(lane,op,createHash('sha256').update('recover:'+pointer.operation).digest('hex'));
   if(claim.status==='claimed'){
    try{const recovered=await inspectRecoverableWorkspace(google,binding,pointer.environment);if(recovered){const rows=await vault.sql`UPDATE pw_control.bindings SET workspace=${recovered.workspace},folder=${recovered.folder},attachments=${recovered.attachments},sheet=${recovered.sheet},stage='ready' WHERE binding=${binding} AND operation=${pointer.operation} AND stage='uninitialized' RETURNING binding`;if(!rows.length)throw Error('SETUP_RECONCILIATION_REQUIRED');await control.finishKnownTerminal(lane,op,claim.capability);return {status:'ready',recovered:true};}await control.finishKnownTerminal(lane,op,claim.capability);}
    catch{await control.finishKnownTerminal(lane,op,claim.capability,{httpStatus:409});return {status:'checking',code:'SETUP_RECONCILIATION_REQUIRED'};}
   }else if(claim.status!=='terminal')return {status:'checking',code:'SETUP_RECONCILIATION_REQUIRED'};
   else if(claim.result.httpStatus>=400)return {status:'checking',code:'SETUP_RECONCILIATION_REQUIRED'};
  }
  // Each known completed step has its own intent; process interruption between steps resumes
  // from persisted pointers. Unknown outcomes never receive a new intent or TTL takeover.
  async function step(name,action){
    const operation=stepId(pointer.operation,name,credential.revision),hash=createHash('sha256').update(JSON.stringify([pointer.workspace,name])).digest('hex');
    const claim=await control.claim(lane,operation,hash);
    if(claim.status==='terminal'){
      if(claim.result.httpStatus>=400)throw Error('SETUP_PREVIOUSLY_REJECTED');
      pointer=await load();
      if(name!=='schema'&&!pointer[{'workspace-folder':'folder',attachments:'attachments',database:'sheet'}[name]])throw Error('SCHEMA_REPAIR_REQUIRED');
      return;
    }
    if(claim.status!=='claimed')throw Error('SETUP_CHECKING');
    try{
      // Discovery is read-only. Files without a trusted pointer require review, never recreation.
      if(name==='workspace-folder'){
        const candidates=(await google.discoverEnvironment(pointer.environment)).filter(file=>file.appProperties?.pw_role!=='upload');
        if(candidates.length)throw Error('SETUP_RECONCILIATION_REQUIRED');
      }
      await control.submitted(lane,operation,claim.capability);
      await action(operation);
      await control.finishKnownTerminal(lane,operation,claim.capability);
      pointer=await load();
      if(afterStep)await afterStep(name);
    }catch(error){
      if(error?.outcomeKnown&&error.httpStatus>=400)await control.finishKnownTerminal(lane,operation,claim.capability,{httpStatus:error.httpStatus});
      throw error;
    }
  }
  try{
    if(!pointer.folder)await step('workspace-folder',async operation=>{
      const file=await google.create('workspace-folder',operation,pointer.workspace);
      await vault.sql`UPDATE pw_control.bindings SET folder=${file.id},stage='folder_known' WHERE binding=${binding}`;
    });
    if(!pointer.attachments)await step('attachments',async operation=>{
      const file=await google.create('attachments',operation,pointer.workspace,pointer.folder);
      await vault.sql`UPDATE pw_control.bindings SET attachments=${file.id} WHERE binding=${binding}`;
    });
    if(!pointer.sheet)await step('database',async operation=>{
      const file=await google.create('database',operation,pointer.workspace,pointer.folder);
      await vault.sql`UPDATE pw_control.bindings SET sheet=${file.id},stage='sheet_known' WHERE binding=${binding}`;
    });
    if(pointer.stage!=='schema_ready')await step('schema',async operation=>{
      await initializeSchema(google,pointer,binding,operation);
      await vault.sql`UPDATE pw_control.bindings SET stage='schema_ready' WHERE binding=${binding}`;
    });
    await inspectWorkspace(google,pointer,binding);
    await vault.sql`UPDATE pw_control.bindings SET stage='ready' WHERE binding=${binding}`;
    return {status:'ready',timezoneConfirmationRequired:true};
  }catch(error){
    const code=['SCHEMA_REPAIR_REQUIRED','SETUP_PREVIOUSLY_REJECTED','SETUP_RECONCILIATION_REQUIRED'].includes(error?.message)?error.message:undefined;
    return {status:'checking',...(code?{code}:{})};
  }
}
