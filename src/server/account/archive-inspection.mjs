import {unzipSync,strFromU8} from 'fflate';
import {coreTables,DomainError,validateCoreState,validateSetting} from '../workspace/domain.mjs';
import {headers,validateUuid} from '../schema.ts';
const tabs=['Settings',...coreTables],allowed=new Set(['workspace.json','manifest.json','README.txt',...tabs.map(tab=>'csv/'+tab+'.csv')]);
export function inspectArchive(bytes,current,pointer){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>8*1024*1024)throw new DomainError('ARCHIVE_TOO_LARGE',413);
 const seen=new Set();let declared=0;let files;
 try{files=unzipSync(bytes,{filter(file){if(!allowed.has(file.name)||seen.has(file.name)||seen.size>=24||!Number.isSafeInteger(file.originalSize)||file.originalSize<0)throw Error('INVALID');seen.add(file.name);declared+=file.originalSize;if(declared>64*1024*1024||file.name==='workspace.json'&&file.originalSize>32*1024*1024||file.name==='manifest.json'&&file.originalSize>1024*1024)throw Error('LIMIT');return file.name==='workspace.json'||file.name==='manifest.json';}});}catch{throw new DomainError('ARCHIVE_INVALID',422);}
 try{
  if(!files['workspace.json']||!files['manifest.json'])throw Error();const workspace=JSON.parse(strFromU8(files['workspace.json'])),manifest=JSON.parse(strFromU8(files['manifest.json']));
  if(manifest.format!=='personal-workspace-export'||manifest.formatVersion!==1||workspace.schemaVersion!==1||manifest.schemaVersion!==1||!validateUuid(workspace.workspaceId)||!Number.isFinite(Date.parse(workspace.timestamp)))throw Error();
  for(const tab of tabs){if(!Array.isArray(workspace.data?.[tab])||workspace.data[tab].length!==manifest.counts?.[tab]||!seen.has('csv/'+tab+'.csv')||!Array.isArray(manifest.columns?.[tab])||headers[tab].some(key=>!manifest.columns[tab].includes(key)))throw Error();}
  validateCoreState(workspace.data);for(const row of workspace.data.Settings){if(typeof row.key!=='string'||!Number.isSafeInteger(row.version)||row.version<1)throw Error();const value=JSON.parse(row.value_json);if(['task_view','task_sort','sidebar_collapsed','task_repeat_rules','avatar_id','display_name','notification_state','appearance','accent_preset','timezone','workspace_name','week_start','locale'].includes(row.key))validateSetting(row.key,value);}
  return {timestamp:workspace.timestamp,sameWorkspace:workspace.workspaceId===pointer.workspace,counts:tabs.map(tab=>{const existing=new Map((current[tab]??[]).map(row=>[row.id??row.key,row]));return {table:tab,count:workspace.data[tab].length,existing:workspace.data[tab].filter(row=>existing.has(row.id??row.key)).length};}),readOnly:true,restorationAvailable:false};
 }catch{throw new DomainError('ARCHIVE_INVALID',422);}
}
