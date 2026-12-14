import {DomainError} from '../workspace/domain.mjs';
import {validateUuid} from '../schema.ts';
import {claimWorkspace,requestHash} from '../workspace/service.mjs';
import {driveSourceContext} from './drive-connections.mjs';
const fileId=value=>{if(typeof value!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(value))throw new DomainError('VALIDATION',400);return value;};
const folderMime='application/vnd.google-apps.folder';
export async function protectWorkspaceFolder(context,target){
 if([context.pointer.folder,context.pointer.attachments,context.pointer.sheet].filter(Boolean).includes(target))throw new DomainError('WORKSPACE_FOLDER_PROTECTED',403);
 const queue=[context.pointer.sheet],seen=new Set();if(!queue[0])throw new DomainError('WORKSPACE_PROTECTION_UNAVAILABLE',409);
 try{while(queue.length){const id=queue.shift();if(id===target)throw new DomainError('WORKSPACE_FOLDER_PROTECTED',403);if(seen.has(id)||seen.size>=100)throw new DomainError('WORKSPACE_PROTECTION_UNAVAILABLE',409);seen.add(id);const node=await context.google.request('driveMetadata',`files/${encodeURIComponent(id)}?supportsAllDrives=true&fields=id,parents(id,isRoot)`);if(node.id!==id||node.parents!==undefined&&!Array.isArray(node.parents)||id===context.pointer.sheet&&!node.parents?.length)throw new DomainError('WORKSPACE_PROTECTION_UNAVAILABLE',409);for(const parent of node.parents??[]){fileId(parent.id);if(parent.id===target)throw new DomainError('WORKSPACE_FOLDER_PROTECTED',403);if(parent.isRoot!==true)queue.push(parent.id);}}}catch(error){if(error instanceof DomainError)throw error;throw new DomainError('WORKSPACE_PROTECTION_UNAVAILABLE',409);}
}
const fields='id,title,mimeType,labels(trashed),version,etag,capabilities(canRename,canTrash)';
export async function inspectDriveFile(context,source,id){
 fileId(id);if([context.pointer.folder,context.pointer.attachments].filter(Boolean).includes(id))throw new DomainError('WORKSPACE_FOLDER_PROTECTED',403);if(id===context.pointer.sheet)throw new DomainError('WORKSPACE_DATABASE_PROTECTED',403);
 const selected=await driveSourceContext(context,source,{write:true});
 const result=await selected.google.request('driveMetadata',`files/${id}?supportsAllDrives=true&fields=${fields}`);
 const file=result;if(!file||file.labels?.trashed)throw new DomainError('FILE_UNAVAILABLE',404);
 const isFolder=file.mimeType===folderMime;if(isFolder)await protectWorkspaceFolder(context,id);
 if(typeof file.etag!=='string'||!/^"[\x21\x23-\x7e]{1,256}"$/.test(file.etag)||!/^\d+$/.test(String(file.version)))throw new DomainError('DRIVE_PRECONDITION_UNAVAILABLE',409);
 return {isFolder,id:file.id,name:file.title,version:String(file.version),etag:file.etag,canRename:file.capabilities?.canRename===true,canTrash:file.capabilities?.canTrash===true};
}
export async function mutateDriveFile(context,input){
 if(!input||Object.keys(input).some(k=>!['operationId','source','fileId','action','expectedVersion','expectedEtag','name','confirmFolderContents'].includes(k))||!validateUuid(input.operationId)||!['rename','trash'].includes(input.action)||(input.source!=='workspace'&&!validateUuid(input.source))||typeof input.expectedVersion!=='string'||!/^\d+$/.test(input.expectedVersion)||typeof input.expectedEtag!=='string'||!/^"[\x21\x23-\x7e]{1,256}"$/.test(input.expectedEtag))throw new DomainError('VALIDATION',400);
 fileId(input.fileId);if(input.action==='rename'&&(typeof input.name!=='string'||!input.name.trim()||input.name.length>200||/[\u0000-\u001f]/.test(input.name)))throw new DomainError('VALIDATION',400);
 const hash=requestHash({kind:'drive-file',...input}),lane='workspace:'+context.binding,claim=await claimWorkspace(context.control,context.binding,input.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true};
 if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 let submitted=false;
 try{
  const binding=(await context.vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${context.binding} AND stage='ready'`)[0];if(!binding)throw new DomainError('WORKSPACE_UNAVAILABLE',404);if(binding.manual_paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
  const selected=await driveSourceContext(context,input.source,{write:true}),file=await inspectDriveFile(context,input.source,input.fileId);
  if(file.isFolder&&input.action==='trash'&&input.confirmFolderContents!==true)throw new DomainError('FOLDER_CONFIRMATION_REQUIRED',400);
  if(file.isFolder&&input.action!=='trash')throw new DomainError('FOLDER_ACTION_NOT_SUPPORTED',422);
  if(file.version!==input.expectedVersion||file.etag!==input.expectedEtag)throw new DomainError('DRIVE_FILE_CONFLICT',412);
  if(!(input.action==='trash'?file.canTrash:file.canRename))throw new DomainError('PERMISSION_REQUIRED',403);
  await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;
  const body=input.action==='trash'?{labels:{trashed:true}}:{title:input.name.trim()};
  const result=await selected.google.request('driveMetadata',`files/${input.fileId}?supportsAllDrives=true&fields=id,title,labels(trashed),version`,{method:'PATCH',body,ifMatch:input.expectedEtag});
  // A successful response is required. Timeouts and 5xx never get retried or called success.
  if(result?.id!==input.fileId||(input.action==='trash'?result.labels?.trashed!==true:result.title!==body.title))return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
  await context.control.finishKnownTerminal(lane,input.operationId,claim.capability);
  return {status:200};
 }catch(error){
  if(!submitted||error instanceof DomainError||error.outcomeKnown){const status=error instanceof DomainError?error.status:error.httpStatus??503;await context.control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:status});if(status===412)throw new DomainError('DRIVE_FILE_CONFLICT',412);throw error;}
  return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 }
}
