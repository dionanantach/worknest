import { createHash,randomUUID } from 'node:crypto';
import { validateUuid } from '../schema.ts';
import { DomainError,executeCommand,operationMarkers } from '../workspace/domain.mjs';
import { requestHash,claimWorkspace,mutateWorkspace } from '../workspace/service.mjs';
import { publicSnapshot } from '../workspace/sheets.mjs';
import { inspectFolderParent } from './folders.mjs';
import {driveSourceContext} from './drive-connections.mjs';
import { validateUpload } from './validation.mjs';
const fileFields='id,name,mimeType,parents,trashed,appProperties';
export async function uploadDocument(context,input){
 const {vault,control,repository,google,binding,pointer}=context;
 if(!validateUuid(input.operationId)||!validateUuid(input.documentId)||input.expectedVersion!==0)throw new DomainError('VALIDATION',400);
 const file=validateUpload(input.bytes,input.name,input.mime),hash=requestHash({kind:'upload',operationId:input.operationId,documentId:input.documentId,expectedVersion:0,name:file.name,mime:file.mime,bytesHash:createHash('sha256').update(file.bytes).digest('hex'),area_id:input.area_id??null,project_id:input.project_id??null,tags_json:input.tags_json??'[]',...(input.parentId?{parentId:input.parentId,expectedParentVersion:input.expectedParentVersion}:{})}),lane='workspace:'+binding;
 await vault.sql`INSERT INTO pw_control.external_operations(binding,operation,kind,request_hash,entity_id,stage) VALUES(${binding},${input.operationId},'upload',${hash},${input.documentId},'planned') ON CONFLICT DO NOTHING`;
 const journal=(await vault.sql`SELECT * FROM pw_control.external_operations WHERE binding=${binding} AND operation=${input.operationId}`)[0];
 if(journal.request_hash!==hash||journal.kind!=='upload')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 const claim=await claimWorkspace(control,binding,input.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true,uploadOperationId:input.operationId,linkPending:journal.stage==='link_pending'};
 if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:input.operationId};
 let submitted=false,fileCreated=false,phase='preflight';
 try{
  const paused=(await vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${binding}`)[0]?.manual_paused;if(paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
  let uploadParent=pointer.attachments;if(input.parentId){if(typeof input.expectedParentVersion!=='string')throw new DomainError('VALIDATION',400);const parent=await inspectFolderParent(context,'workspace',input.parentId);if(parent.version!==input.expectedParentVersion)throw new DomainError('DRIVE_FILE_CONFLICT',412);uploadParent=parent.id;}
  const snapshot=await repository.read();
  const ids=await google.request('drive','files/generateIds?count=1&space=drive&type=files'),fileId=ids.ids?.[0];if(typeof fileId!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(fileId))throw Error('FILE_ID_UNAVAILABLE');
  const command={operationId:input.operationId,table:'Documents',action:'create',id:input.documentId,expectedVersion:0,data:{name:file.name,mime_type:file.mime,drive_file_id:fileId,url:`https://drive.google.com/file/d/${fileId}/view`,source_type:'app_upload',availability:'available',area_id:input.area_id??null,project_id:input.project_id??null,tags_json:input.tags_json??'[]',is_favorite:false}},now=new Date().toISOString();
  const result=executeCommand(snapshot.state,command,now,{integration:true});
  await vault.sql`UPDATE pw_control.external_operations SET external_id=${fileId},stage='uploading',updated_at=now() WHERE binding=${binding} AND operation=${input.operationId}`;
  const boundary='pw_'+randomUUID(),metadata={id:fileId,name:file.name,mimeType:file.mime,parents:[uploadParent],appProperties:{pw_app:'personal-workspace',pw_env:pointer.environment,pw_role:'upload',...(input.parentId?{pw_parent:uploadParent}:{}),pw_workspace:pointer.workspace,pw_operation:input.operationId}};
  const body=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${file.mime}\r\n\r\n`),file.bytes,Buffer.from(`\r\n--${boundary}--\r\n`)]);
  await control.submitted(lane,input.operationId,claim.capability);submitted=true;phase='drive';
  const created=await google.request('driveUpload',`files?uploadType=multipart&fields=${fileFields}`,{method:'POST',rawBody:body,contentType:`multipart/related; boundary=${boundary}`});
  if(created.id!==fileId||created.mimeType!==file.mime||!created.parents?.includes(uploadParent))throw Error('FILE_PROVENANCE_UNKNOWN');fileCreated=true;
  await vault.sql`UPDATE pw_control.external_operations SET stage='uploaded',updated_at=now() WHERE binding=${binding} AND operation=${input.operationId}`;
  phase='sheets';await repository.commit(snapshot,result.changes,operationMarkers(result.changes,command,hash,now),input.operationId,now);
  await vault.sql`UPDATE pw_control.external_operations SET stage='linked',updated_at=now() WHERE binding=${binding} AND operation=${input.operationId}`;
  await control.finishKnownTerminal(lane,input.operationId,claim.capability,{resultingVersion:1});
  return {status:200,snapshot:publicSnapshot({...snapshot,state:result.state},pointer),uploadOperationId:input.operationId};
 }catch(error){
  if(!submitted||error instanceof DomainError||error?.outcomeKnown){
   const status=error instanceof DomainError?error.status:error?.httpStatus??503;
   try{if(fileCreated)await vault.sql`UPDATE pw_control.external_operations SET stage='link_pending',updated_at=now() WHERE binding=${binding} AND operation=${input.operationId}`;
   await control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:status});}catch{return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:input.operationId};}
   return {status,code:fileCreated?'FILE_SAVED_LINK_FAILED':error.code??'UPLOAD_REJECTED',uploadOperationId:input.operationId,linkPending:fileCreated};
  }
  // Unknown Google or control outcome: no retry, no permission/delete compensation.
  return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:input.operationId,stage:phase};
 }
}
export async function completeUploadLink(context,input){
 const {vault,google,binding,pointer}=context;
 if(!validateUuid(input.uploadOperationId)||!validateUuid(input.operationId))throw new DomainError('VALIDATION',400);
 const j=(await vault.sql`SELECT * FROM pw_control.external_operations WHERE binding=${binding} AND operation=${input.uploadOperationId}`)[0];
 if(!j||j.kind!=='upload'||!['link_pending','linked'].includes(j.stage)||!j.external_id)throw new DomainError('UPLOAD_NOT_READY',409);
 const file=await google.request('drive',`files/${encodeURIComponent(j.external_id)}?fields=${fileFields}`);
 if(file.trashed||file.appProperties?.pw_operation!==input.uploadOperationId||file.appProperties?.pw_workspace!==pointer.workspace||file.appProperties?.pw_role!=='upload'||!file.parents?.includes(file.appProperties?.pw_parent??pointer.attachments))throw new DomainError('FILE_UNAVAILABLE',404);
 const snapshot=await context.repository.read(),existing=snapshot.state.Documents.find(d=>d.id===j.entity_id&&!d.deleted_at);
 if(existing){if(existing.drive_file_id!==j.external_id)throw new DomainError('DOCUMENT_ALREADY_LINKED',409);return {status:200,replayed:true};}
 const command={operationId:input.operationId,table:'Documents',action:'create',id:j.entity_id,expectedVersion:0,data:{name:file.name,mime_type:file.mimeType,drive_file_id:file.id,url:`https://drive.google.com/file/d/${file.id}/view`,source_type:'app_upload',availability:'available',area_id:input.area_id??null,project_id:input.project_id??null,tags_json:input.tags_json??'[]',is_favorite:false}};
 const result=await mutateWorkspace({...context,command,integration:true});
 if(result.status===200)await vault.sql`UPDATE pw_control.external_operations SET stage='linked',updated_at=now() WHERE binding=${binding} AND operation=${input.uploadOperationId}`;
 return result;
}
export async function appVisibleFiles(google){
 const files=[],seen=new Set();let token;
 do{const query=new URLSearchParams({q:"trashed=false and (mimeType='application/pdf' or mimeType='image/png' or mimeType='image/jpeg' or mimeType='text/plain')",pageSize:'100',fields:'files(id,name,mimeType),nextPageToken',...(token?{pageToken:token}:{})});const response=await google.request('drive','files?'+query);files.push(...response.files);if(files.length>1000)throw new DomainError('FILE_LIST_CAPACITY');token=response.nextPageToken;if(token&&seen.has(token))throw Error('PAGINATION_INVALID');if(token)seen.add(token);if(seen.size>20)throw new DomainError('FILE_LIST_CAPACITY');}while(token);
 return files;
}
export async function linkVisibleFile(context,input){
 if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['operationId','documentId','fileId','area_id','project_id','tags_json'].includes(k))||!validateUuid(input.operationId)||!validateUuid(input.documentId))throw new DomainError('VALIDATION',400);
 if(!/^[A-Za-z0-9_-]{5,200}$/.test(input.fileId))throw new DomainError('VALIDATION',400);
 const file=await context.google.request('drive',`files/${encodeURIComponent(input.fileId)}?fields=id,name,mimeType,trashed&supportsAllDrives=true`);
 if(file.trashed||!['application/pdf','image/png','image/jpeg','text/plain'].includes(file.mimeType))throw new DomainError('FILE_UNAVAILABLE',404);
 const command={operationId:input.operationId,table:'Documents',action:'create',id:input.documentId,expectedVersion:0,data:{name:file.name,mime_type:file.mimeType,drive_file_id:file.id,url:`https://drive.google.com/file/d/${file.id}/view`,source_type:'app_visible',availability:'available',area_id:input.area_id??null,project_id:input.project_id??null,tags_json:input.tags_json??'[]',is_favorite:false}};
 return mutateWorkspace({...context,command,integration:true});
}
export async function refreshDocumentAvailability(context,input){
 if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['operationId','documentId','expectedVersion'].includes(k))||!validateUuid(input.operationId)||!validateUuid(input.documentId)||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1)throw new DomainError('VALIDATION',400);
 const snapshot=await context.repository.read(),row=snapshot.state.Documents.find(d=>d.id===input.documentId&&!d.deleted_at);if(!row)throw new DomainError('NOT_FOUND',404);if(row.source_type==='external_link')return {status:200,linkOnly:true};
 let availability='unknown';
 try{const file=await context.google.request('drive',`files/${encodeURIComponent(row.drive_file_id)}?fields=id,trashed`);availability=file.trashed?'missing':'available';}
 catch(error){if(error.httpStatus===403)availability='inaccessible';else if(error.httpStatus!==404)throw error;}
 return mutateWorkspace({...context,integration:true,command:{operationId:input.operationId,table:'Documents',action:'update',id:row.id,expectedVersion:input.expectedVersion,data:{availability}}});
}

// Google enforces per-user file access; optional metadata scope is gated before broad listing.
/** @param {any} context @param {string|null} folderId @param {string} mode @param {string|null} pageToken */
export async function browseDriveFolder(context,folderId=null,mode='app',pageToken=null){
 if(context.sourceId&&mode==='app')throw new DomainError('DRIVE_SOURCE_MODE',400);
 const folderMime='application/vnd.google-apps.folder',fields='id,name,mimeType,hasThumbnail,modifiedTime,size,webViewLink,ownedByMe,driveId,shared,version,isAppAuthorized,capabilities(canEdit,canRename,canTrash)';
 if(!['app','all','my','shared'].includes(mode))throw new DomainError('VALIDATION',400);
 const credential=await context.vault?.credential(context.binding),granted=credential?.value.scope?.split(' ')??[],fullDriveGranted=granted.some(scope=>['https://www.googleapis.com/auth/drive.metadata.readonly','https://www.googleapis.com/auth/drive.metadata'].includes(scope));
 if(mode!=='app'&&!fullDriveGranted)throw new DomainError('DRIVE_LIST_PERMISSION_REQUIRED',403);
 if(pageToken!==null&&(typeof pageToken!=='string'||pageToken.length>4096||!pageToken))throw new DomainError('VALIDATION',400);
 const full=mode!=='app';if(folderId==='root'&&!full)throw new DomainError('VALIDATION',400);
 if(folderId!==null&&(typeof folderId!=='string'||folderId!=='root'&&!/^[A-Za-z0-9_-]{5,200}$/.test(folderId)))throw new DomainError('VALIDATION',400);
 const folder=folderId&&folderId!=='root'?await context.google.request('drive',`files/${encodeURIComponent(folderId)}?fields=id,name,mimeType,trashed&supportsAllDrives=true`):null;
 if(folder&&(folder.trashed||folder.mimeType!==folderMime))throw new DomainError('FILE_UNAVAILABLE',404);
 const query=folderId?`trashed=false and '${folderId}' in parents`:mode==='my'?"trashed=false and 'root' in parents":mode==='shared'?"trashed=false and sharedWithMe":full?"trashed=false":`trashed=false and mimeType='${folderMime}'${fullDriveGranted?" and appProperties has { key='pw_app' and value='personal-workspace' }":''}`;
 const files=[],seen=new Set();let token=pageToken;
 do{const params=new URLSearchParams({q:query,pageSize:'100',orderBy:'folder,name',fields:`files(${fields}),nextPageToken`,...(full?{includeItemsFromAllDrives:'true',supportsAllDrives:'true'}:{}),...(token?{pageToken:token}:{})});const page=await context.google.request('drive','files?'+params);files.push(...(page.files??[]));if(files.length>1000)throw new DomainError('FILE_LIST_CAPACITY');token=page.nextPageToken;if(token&&seen.has(token))throw new DomainError('PAGINATION_INVALID',503);if(token)seen.add(token);if(seen.size>20)throw new DomainError('FILE_LIST_CAPACITY');if(full)break;}while(token);
 return {accountLabel:credential?.value.profile_email??'Akun Google aktif',nextPageToken:full?token??null:null,folder:folder?{id:folder.id,name:folder.name}:null,uploadFolderId:context.pointer.attachments,fullDriveGranted,manageGranted:granted.includes('https://www.googleapis.com/auth/drive.metadata'),mode,files:files.map(file=>({...file,location:file.driveId?'shared_drive':file.ownedByMe===true?'mine':file.ownedByMe===false?'shared':'unknown',webViewLink:driveWebLink(file),canEdit:file.id!==context.pointer.sheet&&!!file.capabilities?.canEdit&&!!googleEditor(file.mimeType),canRename:file.id!==context.pointer.sheet&&file.mimeType!==folderMime&&!!file.capabilities?.canRename,canTrash:![context.pointer.sheet,context.pointer.folder,context.pointer.attachments].includes(file.id)&&!!file.capabilities?.canTrash,canManage:granted.includes('https://www.googleapis.com/auth/drive.metadata')||granted.includes('https://www.googleapis.com/auth/drive.file')&&!!file.isAppAuthorized,workspaceDatabase:file.id===context.pointer.sheet,workspaceProtected:[context.pointer.sheet,context.pointer.folder,context.pointer.attachments].includes(file.id),capabilities:undefined}))};
}

const googleEditors={'application/vnd.google-apps.document':'document','application/vnd.google-apps.spreadsheet':'spreadsheets','application/vnd.google-apps.presentation':'presentation','application/vnd.google-apps.drawing':'drawings'};
export function googleEditor(mime){return Object.hasOwn(googleEditors,mime)?googleEditors[mime]:null;}
export function driveWebLink(file){if(file.mimeType==='application/vnd.google-apps.folder')return `https://drive.google.com/drive/folders/${encodeURIComponent(file.id)}`;const editor=googleEditor(file.mimeType);if(editor&&/^[A-Za-z0-9_-]{5,200}$/.test(file.id))return `https://docs.google.com/${editor}/d/${file.id}/edit`;return `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view`;}

export async function saveDriveShortcut(context,input){
 if(!input||Object.keys(input).some(k=>!['operationId','documentId','source','fileId','expectedVersion'].includes(k))||!validateUuid(input.operationId)||!validateUuid(input.documentId)||input.expectedVersion!==0||typeof input.fileId!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(input.fileId)||(input.source!=='workspace'&&!validateUuid(input.source)))throw new DomainError('VALIDATION',400);
 const selected=await driveSourceContext(context,input.source),file=await selected.google.request('drive',`files/${input.fileId}?supportsAllDrives=true&fields=id,name,mimeType,trashed`);
 if(file.trashed||file.id!==input.fileId||typeof file.name!=='string'||!file.name.trim()||typeof file.mimeType!=='string')throw new DomainError('FILE_UNAVAILABLE',404);
 return mutateWorkspace({...context,integration:true,command:{operationId:input.operationId,table:'Documents',action:'create_drive_shortcut',id:input.documentId,expectedVersion:0,data:{source:input.source,fileId:file.id,mimeType:file.mimeType,name:file.name,url:driveWebLink(file)}}});
}
