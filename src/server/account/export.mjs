import { zipSync,strToU8,unzipSync,strFromU8 } from 'fflate';
import { headers,validateUuid } from '../schema.ts';
import { coreTables,DomainError,validateCoreState } from '../workspace/domain.mjs';
import { claimWorkspace,requestHash } from '../workspace/service.mjs';
const tabs=['Settings',...coreTables];
export function csvCell(value){
 let text=value===null||value===undefined?'':String(value);
 if(/^[\s\p{Cc}\p{Cf}]*[=+@-]/u.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export function exportData(snapshot,pointer,timestamp=new Date().toISOString()){
 const settings=Object.fromEntries(snapshot.state.Settings.filter(r=>['workspace_name','locale','timezone','week_start','appearance','accent_preset','calendar_enabled','calendar_id'].includes(r.key)).map(r=>[r.key,JSON.parse(r.value_json)]));
 const columns=Object.fromEntries(tabs.map(tab=>[tab,[...new Set([...headers[tab],...(snapshot.mapping?.[tab]?.keys?.()??[]),...snapshot.state[tab].flatMap(row=>Object.keys(row))])]]));
 const data=Object.fromEntries(tabs.map(tab=>[tab,snapshot.state[tab].map(row=>Object.fromEntries(columns[tab].map(key=>[key,row[key]??null])))]));
 const warnings=['Original Drive files and Calendar agenda are not bundled. Documents contain references only.','Snapshot barrier serializes application writes; manual Google Sheets edits outside the app cannot be locked. Two matching reads were verified.','CSV formula-like strings are prefixed with an apostrophe; workspace.json preserves exact original text.','User-added columns in managed entity tables are included; user-managed extra tabs and operational control/system records are not bundled. Export those directly through Google if needed.','This is an export format; importing/restoring through the app is not available.'];
 return {workspace:{schemaVersion:1,workspaceId:pointer.workspace,timestamp,settings,data},manifest:{format:'personal-workspace-export',formatVersion:1,schemaVersion:1,timestamp,timeZone:settings.timezone,columns,counts:Object.fromEntries(tabs.map(tab=>[tab,data[tab].length])),warnings}};
}
export function exportZip(snapshot,pointer){
 const {workspace,manifest}=exportData(snapshot,pointer),files={'workspace.json':strToU8(JSON.stringify(workspace,null,2)),'manifest.json':strToU8(JSON.stringify(manifest,null,2)),'README.txt':strToU8('Personal Workspace export\n\n'+manifest.warnings.join('\n')+'\n\nKeep this archive private. For file and agenda copies use your Google Drive and Calendar export controls. No credentials or control-plane records are included.\n')};
 for(const tab of tabs)files[`csv/${tab}.csv`]=strToU8(manifest.columns[tab].map(csvCell).join(',')+'\r\n'+workspace.data[tab].map(row=>manifest.columns[tab].map(key=>csvCell(row[key])).join(',')).join('\r\n')+'\r\n');
 if(Object.values(files).reduce((sum,bytes)=>sum+bytes.byteLength,0)>64*1024*1024)throw new DomainError('EXPORT_TOO_LARGE',413);
 return {bytes:zipSync(files,{level:1}),manifest};
}
export function validateExportZip(bytes){
 const files=unzipSync(bytes),workspace=JSON.parse(strFromU8(files['workspace.json'])),manifest=JSON.parse(strFromU8(files['manifest.json']));
 if(manifest.schemaVersion!==1||workspace.schemaVersion!==1||!validateUuid(workspace.workspaceId)||tabs.some(tab=>!Array.isArray(workspace.data?.[tab])||manifest.counts[tab]!==workspace.data[tab].length||!files[`csv/${tab}.csv`]))throw new DomainError('EXPORT_INVALID',422);
 validateCoreState(workspace.data);return {workspace,manifest,files};
}
export async function createWorkspaceExport(context,input){
 if(!input||Object.keys(input).some(k=>!['operationId','expectedVersion'].includes(k))||!validateUuid(input.operationId)||input.expectedVersion!==1)throw new DomainError('VALIDATION',400);
 const lane='workspace:'+context.binding,hash=requestHash({kind:'export',...input}),claim=await claimWorkspace(context.control,context.binding,input.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')throw new DomainError('EXPORT_ALREADY_FINISHED',409); // No archive persisted in control store; a new read intent is safe.
 if(claim.status!=='claimed')return {status:202,code:'EXPORT_CHECKING'};
 try{
  let first=await context.repository.read(),second=await context.repository.read();
  if(requestHash(first.state)!==requestHash(second.state)){first=second;second=await context.repository.read();if(requestHash(first.state)!==requestHash(second.state))throw new DomainError('MANUAL_EDIT_CONFLICT',409);}
  const result=exportZip(second,context.pointer);validateExportZip(result.bytes);
  await context.control.finishKnownTerminal(lane,input.operationId,claim.capability);return {status:200,...result};
 }catch(error){await context.control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:error.status??503});throw error;}
}
