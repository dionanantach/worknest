import {DomainError} from '../workspace/domain.mjs';
import {validateUuid} from '../schema.ts';
import {claimWorkspace,requestHash} from '../workspace/service.mjs';
const mime='application/vnd.google-apps.folder';
function parentId(context,id){const value=id||context.pointer.attachments;if(value!=='root'&&(typeof value!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(value)))throw new DomainError('VALIDATION',400);return value;}
export async function inspectFolderParent(context,source,id){
 if(source!=='workspace')throw new DomainError('FOLDER_CREATE_WORKSPACE_ONLY',403);
 const parent=parentId(context,id);
 const folder=await context.google.request('drive',`files/${parent}?supportsAllDrives=true&fields=id,name,mimeType,trashed,version,capabilities(canAddChildren)`);
 if(folder.mimeType!==mime||folder.trashed)throw new DomainError('FILE_UNAVAILABLE',404);
 if(!folder.capabilities?.canAddChildren)throw new DomainError('PERMISSION_REQUIRED',403);
 if(!/^\d+$/.test(String(folder.version))||!/^[A-Za-z0-9_-]{5,200}$/.test(folder.id))throw new DomainError('DRIVE_PRECONDITION_UNAVAILABLE',409);
 return {id:folder.id,name:folder.name,version:String(folder.version)};
}
export async function createDriveFolder(context,input){
 if(!input||Object.keys(input).some(k=>!['operationId','source','parentId','expectedVersion','name'].includes(k))||!validateUuid(input.operationId)||input.source!=='workspace'||typeof input.name!=='string'||!input.name.trim()||input.name.length>200||/[\u0000-\u001f]/.test(input.name)||typeof input.expectedVersion!=='string'||!/^\d+$/.test(input.expectedVersion))throw new DomainError('VALIDATION',400);
 parentId(context,input.parentId);
 const lane='workspace:'+context.binding,claim=await claimWorkspace(context.control,context.binding,input.operationId,requestHash({kind:'create-folder',...input}));
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true};
 if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 let submitted=false;
 try{
 const binding=(await context.vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${context.binding} AND stage='ready'`)[0];if(!binding)throw new DomainError('WORKSPACE_UNAVAILABLE',404);if(binding.manual_paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
 const parent=await inspectFolderParent(context,input.source,input.parentId);if(parent.version!==input.expectedVersion)throw new DomainError('DRIVE_FILE_CONFLICT',412);
 const generated=await context.google.request('drive','files/generateIds?count=1&space=drive&type=files');const id=generated.ids?.[0];if(typeof id!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(id))throw new DomainError('DEPENDENCY_UNAVAILABLE',503);
 await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;
 const folder=await context.google.request('drive','files?supportsAllDrives=true&fields=id,name,mimeType,parents',{method:'POST',body:{id,name:input.name.trim(),mimeType:mime,parents:[parent.id],appProperties:{pw_app:'personal-workspace',pw_role:'user-folder',pw_workspace:context.pointer.workspace,pw_operation:input.operationId,pw_env:'local'}}});
 if(folder?.id!==id||folder.mimeType!==mime||folder.name!==input.name.trim()||!folder.parents?.includes(parent.id))return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 await context.control.finishKnownTerminal(lane,input.operationId,claim.capability);return {status:200};
 }catch(error){if(!submitted||error instanceof DomainError||error.outcomeKnown){await context.control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:error.status??error.httpStatus??503});throw error;}return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};}
}
