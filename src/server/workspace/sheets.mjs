import { headers,mapHeaders,parseRow,literalCell } from '../schema.ts';
import { coreTables,limits,validateCoreState,validateSetting,DomainError } from './domain.mjs';
const tabs=['_System','Settings',...coreTables];
export class SheetsWorkspaceRepository{
 constructor(google,pointer,binding){this.google=google;this.pointer=pointer;this.binding=binding;}
 async readSettings(){
  const query=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});query.append('ranges','_System!1:2');query.append('ranges','Settings!A1:ZZ1002');
  const data=await this.google.request('sheets',`spreadsheets/${this.pointer.sheet}/values:batchGet?${query}`),systemMap=mapHeaders('_System',data.valueRanges?.[0]?.values?.[0]??[]),settingsMap=mapHeaders('Settings',data.valueRanges?.[1]?.values?.[0]??[]),system=parseRow(systemMap,data.valueRanges?.[0]?.values?.[1]??[]);
  if(system.workspace_id!==this.pointer.workspace||system.owner_binding!==this.binding||system.schema_version!==1||system.environment!==this.pointer.environment||system.setup_state!=='ready')throw new DomainError('SCHEMA_REPAIR_REQUIRED');
  const rows=data.valueRanges[1].values.slice(1).filter(row=>row.some(v=>v!==''&&v!==null)).map(row=>parseRow(settingsMap,row));
  if(rows.length>1000||new Set(rows.map(row=>row.key)).size!==rows.length)throw new DomainError('SCHEMA_REPAIR_REQUIRED');
  for(const row of rows){if(!Number.isSafeInteger(row.version)||row.version<1)throw new DomainError('SCHEMA_REPAIR_REQUIRED');try{const value=JSON.parse(row.value_json);if(['appearance','accent_preset','timezone','workspace_name','avatar_id','display_name','notification_state','task_view','task_sort','sidebar_collapsed','task_repeat_rules'].includes(row.key))validateSetting(row.key,value);}catch{throw new DomainError('SCHEMA_REPAIR_REQUIRED');}}
  if(['calendar_enabled','calendar_id'].some(key=>!rows.some(row=>row.key===key)))throw new DomainError('SCHEMA_REPAIR_REQUIRED');
  return {state:{Settings:rows}};
 }
 async read(){
  const metadata=await this.google.request('sheets',`spreadsheets/${this.pointer.sheet}?fields=sheets(properties(sheetId,title,gridProperties(rowCount)))`);
  const sheetIds=Object.fromEntries(metadata.sheets.map(s=>[s.properties.title,s.properties.sheetId]));
  if([...tabs,'ActivityLogs'].some(title=>sheetIds[title]===undefined))throw new DomainError('SCHEMA_REPAIR_REQUIRED');
  const query=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});
  for(const title of tabs)query.append('ranges',`${title}!A1:ZZ${title==='_System'?3:title==='Settings'?1002:limits[title]+2}`);
  query.append('ranges','ActivityLogs!A1:ZZ1');
  const response=await this.google.request('sheets',`spreadsheets/${this.pointer.sheet}/values:batchGet?${query}`);
  const state={},mapping={},positions={},appendRows={};
  for(const [index,title] of [...tabs,'ActivityLogs'].entries()){
   const physical=response.valueRanges?.[index]?.values??[];mapping[title]=mapHeaders(title,physical[0]??[]);positions[title]=new Map();appendRows[title]=physical.length;
   if(title==='ActivityLogs')continue;
   state[title]=[];
   for(let n=1;n<physical.length;n++){
    if(!physical[n].some(value=>value!==''&&value!==null))continue;
    const row=parseRow(mapping[title],physical[n],title),key=title==='_System'?row.workspace_id:title==='Settings'?row.key:row.id;
    if(positions[title].has(key))throw new DomainError('SCHEMA_REPAIR_REQUIRED');positions[title].set(key,n);state[title].push(row);
   }
   if(state[title].length>(title==='_System'?1:title==='Settings'?1000:limits[title]))throw new DomainError('WORKSPACE_CAPACITY');
  }
  const system=state._System[0];
  if(!system||state._System.length!==1||system.workspace_id!==this.pointer.workspace||system.owner_binding!==this.binding||system.schema_version!==1||system.environment!==this.pointer.environment||system.app_namespace!=='personal-workspace'||system.setup_state!=='ready')throw new DomainError('SCHEMA_REPAIR_REQUIRED');
  const required=['workspace_name','locale','timezone','week_start','appearance','accent_preset','calendar_enabled','calendar_id'];
  for(const row of state.Settings){if(typeof row.key!=='string'||!Number.isSafeInteger(row.version)||row.version<1)throw new DomainError('SCHEMA_REPAIR_REQUIRED');try{const value=JSON.parse(row.value_json);if(['workspace_name','locale','timezone','week_start','appearance','accent_preset','avatar_id','display_name','notification_state','task_view','task_sort','sidebar_collapsed','task_repeat_rules'].includes(row.key))validateSetting(row.key,value);else if(row.key==='calendar_enabled'&&typeof value!=='boolean'||row.key==='calendar_id'&&value!==null&&value!=='primary')throw Error('SETTING_INVALID');}catch{throw new DomainError('SCHEMA_REPAIR_REQUIRED');}}
  if(required.some(key=>!state.Settings.some(s=>s.key===key)))throw new DomainError('SCHEMA_REPAIR_REQUIRED');
  validateCoreState(state);
  return {state,mapping,positions,appendRows,sheetIds,rowCounts:Object.fromEntries(metadata.sheets.map(s=>[s.properties.title,s.properties.gridProperties?.rowCount??1000]))};
 }
 async commit(snapshot,changes,markers,operation,now){
  const requests=[],expanded=new Map();
  const write=(title,row,rowIndex)=>{
   const current=expanded.get(title)??snapshot.rowCounts[title];
   if(rowIndex>=current){const length=rowIndex-current+20;requests.push({appendDimension:{sheetId:snapshot.sheetIds[title],dimension:'ROWS',length}});expanded.set(title,current+length);}
   // Individual mapped fields preserve unknown columns and external column order.
   for(const [key,value] of Object.entries(row)){
    if(!headers[title].includes(key))continue;
    const columnIndex=snapshot.mapping[title].get(key);
    requests.push({updateCells:{start:{sheetId:snapshot.sheetIds[title],rowIndex,columnIndex},rows:[{values:[literalCell(value)]}],fields:'userEnteredValue'}});
   }
  };
  for(const {table,row} of changes){const key=row.id??row.key;let rowIndex=snapshot.positions[table].get(key);
   if(rowIndex===undefined){rowIndex=Math.max(1,snapshot.appendRows[table]++);snapshot.positions[table].set(key,rowIndex);}
   write(table,row,rowIndex);
  }
  const logMap=snapshot.mapping.ActivityLogs;
  requests.push({appendCells:{sheetId:snapshot.sheetIds.ActivityLogs,rows:markers.map(marker=>({values:Array.from({length:logMap.size},(_,index)=>{const key=[...logMap].find(([,column])=>column===index)?.[0];return literalCell(key&&Object.hasOwn(marker,key)?marker[key]:null);})})),fields:'userEnteredValue'}});
  write('_System',{updated_at:now,last_operation_id:operation},1);
  const serialized=JSON.stringify({requests});if(Buffer.byteLength(serialized)>1800000)throw new DomainError('MUTATION_TOO_LARGE',413);
  await this.google.request('sheets',`spreadsheets/${this.pointer.sheet}:batchUpdate`,{method:'POST',body:{requests}});
 }
}
export function publicSnapshot(snapshot,pointer){
 const settings=Object.fromEntries(snapshot.state.Settings.filter(row=>['workspace_name','locale','timezone','week_start','appearance','accent_preset','calendar_enabled','calendar_id','avatar_id','display_name','notification_state','task_view','task_sort','sidebar_collapsed','task_repeat_rules'].includes(row.key)).map(row=>[row.key,{value:JSON.parse(row.value_json),version:row.version}]));
 return {accountKey:pointer.workspace,fetchedAt:new Date().toISOString(),settings,...Object.fromEntries(coreTables.map(title=>[title,snapshot.state[title].map(row=>Object.fromEntries(headers[title].map(key=>[key,row[key]??null]))) ])),paused:!!pointer.manual_paused};
}
