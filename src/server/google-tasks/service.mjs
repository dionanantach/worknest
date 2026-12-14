import {DomainError,executeCommand,operationMarkers} from '../workspace/domain.mjs';
import {validateUuid} from '../schema.ts';
import {claimWorkspace,requestHash,derivedOperation} from '../workspace/service.mjs';
import {publicSnapshot} from '../workspace/sheets.mjs';
import {GoogleTasksRepository} from './repository.mjs';
import {tasksScope,externalId,tasksEtag,localTask,remoteTask,taskHash,taskBody,syncDirection,linkedTask} from './model.mjs';
/** @param {any} context @param {string|null} taskId */
export async function googleTasksState(context,taskId=null){
 const granted=(await context.vault.credential(context.binding))?.value.scope?.split(' ').includes(tasksScope);
 if(!granted)return {connected:false,lists:[]};
 const api=new GoogleTasksRepository(context.google);
 if(!taskId)return {connected:true,lists:await api.lists()};
 if(!validateUuid(taskId))throw new DomainError('VALIDATION',400);
 const snapshot=await context.repository.read(),task=snapshot.state.Tasks.find(r=>r.id===taskId&&!r.deleted_at);if(!task)throw new DomainError('NOT_FOUND',404);
 const link=linkedTask(snapshot.state,taskId);if(!link)return {connected:true,linked:false};
 const remote=await api.get(link.value.listId,link.value.taskId);
 return {connected:true,linked:true,etag:tasksEtag(remote.etag),remote:remoteTask(remote)};
}
export async function syncGoogleTask(context,input){
 if(!input||Object.keys(input).some(k=>!['operationId','taskId','expectedVersion','expectedRelationVersion','listId','expectedRemoteEtag','resolution'].includes(k))||!validateUuid(input.operationId)||!validateUuid(input.taskId)||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1||!Number.isSafeInteger(input.expectedRelationVersion)||input.expectedRelationVersion<0||!['auto','workspace','google','unlink'].includes(input.resolution))throw new DomainError('VALIDATION',400);
 const lane='workspace:'+context.binding,hash=requestHash({kind:'google-tasks',...input}),claim=await claimWorkspace(context.control,context.binding,input.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true};
 if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 let submitted=false,externalChanged=false;
 try{
 const paused=(await context.vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${context.binding} AND stage='ready'`)[0];if(!paused)throw new DomainError('WORKSPACE_NOT_READY',409);if(paused.manual_paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
 const snapshot=await context.repository.read(),task=snapshot.state.Tasks.find(r=>r.id===input.taskId&&!r.deleted_at);if(!task)throw new DomainError('NOT_FOUND',404);if(task.version!==input.expectedVersion)throw new DomainError('CONFLICT',409);
 const link=linkedTask(snapshot.state,task.id);if((link?.relation.version??0)!==input.expectedRelationVersion)throw new DomainError('CONFLICT',409);
 const now=new Date().toISOString();let state=snapshot.state,changes=[];
 const apply=(command)=>{const result=executeCommand(state,command,now,{integration:true});state=result.state;changes.push(...result.changes);};
 if(input.resolution==='unlink'){
  if(!link)throw new DomainError('NOT_FOUND',404);
  apply({operationId:input.operationId,table:'Relations',action:'delete',id:link.relation.id,expectedVersion:link.relation.version,data:{}});
 }else{
  if(!(await context.vault.credential(context.binding))?.value.scope?.split(' ').includes(tasksScope))throw new DomainError('TASKS_NOT_CONNECTED',409);
  const api=new GoogleTasksRepository(context.google),local=localTask(task);let remote,listId,remoteId,direction;
  if(!link){
   if(input.resolution!=='auto')throw new DomainError('VALIDATION',400);listId=externalId(input.listId);
   if(state.Relations.some(r=>!r.deleted_at&&r.target_type==='google_task'&&JSON.parse(r.target_id).listId!==listId))throw new DomainError('TASKS_LIST_LOCKED',409);
   const list=await api.list(listId);if(list.id!==listId)throw new DomainError('TASKS_LIST_UNAVAILABLE',404);
   // No caller-chosen ID or automatic POST retry exists in Tasks REST. Submitted+unknown freezes the lane.
   await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;
   remote=await api.create(listId,taskBody(local));externalChanged=true;remoteId=externalId(remote.id);direction='push';
  }else{
   listId=link.value.listId;remoteId=link.value.taskId;remote=await api.get(listId,remoteId);
   if(remote.id!==remoteId)throw new DomainError('TASKS_REMOTE_UNAVAILABLE',404);
   if(tasksEtag(remote.etag)!==tasksEtag(input.expectedRemoteEtag))throw new DomainError('TASKS_REMOTE_CONFLICT',412);
   direction=syncDirection(local,remoteTask(remote),link.value,input.resolution);
   if(direction==='push'&&taskHash(local)!==taskHash(remoteTask(remote))){
    await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;
    remote=await api.patch(listId,remoteId,taskBody(local),input.expectedRemoteEtag);externalChanged=true;
   }
   if(direction==='pull'){
    const value=remoteTask(remote);apply({operationId:input.operationId,table:'Tasks',action:'update',id:task.id,expectedVersion:task.version,data:{title:value.title,description:value.notes,due_date:value.date,status:value.status==='completed'?'done':task.status==='in_progress'?'in_progress':'todo'}});
   }
  }
  const projected=remoteTask(remote),finalTask=state.Tasks.find(r=>r.id===task.id);if(remote.id!==remoteId||taskHash(localTask(finalTask))!==taskHash(projected))throw new DomainError('TASKS_RESULT_UNVERIFIED',503);
  const target_id=JSON.stringify({listId,taskId:remoteId,etag:tasksEtag(remote.etag),localHash:taskHash(localTask(finalTask)),remoteHash:taskHash(projected)});
  apply({operationId:input.operationId,table:'Relations',action:link?'update':'create',id:link?.relation.id??derivedOperation(input.operationId,'google-task'),expectedVersion:link?.relation.version??0,data:link?{target_id}:{source_type:'task',source_id:task.id,target_type:'google_task',target_id,relation_kind:'reference'}});
 }
 if(!submitted){await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;}
 await context.repository.commit(snapshot,changes,operationMarkers(changes,{operationId:input.operationId},hash,now),input.operationId,now);
 await context.control.finishKnownTerminal(lane,input.operationId,claim.capability);
 return {status:200,snapshot:publicSnapshot({...snapshot,state},context.pointer)};
 }catch(error){
  if(externalChanged||submitted&&!(error instanceof DomainError||error.outcomeKnown))return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
  await context.control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:error.status??error.httpStatus??503});
  if(error.httpStatus===412)throw new DomainError('TASKS_REMOTE_CONFLICT',412);
  if(error.httpStatus===404)throw new DomainError('TASKS_REMOTE_REMOVED',409);
  throw error;
 }
}

/** @param {any} context @param {string} listId @param {string|null} pageToken */
export async function googleTasksAvailable(context,listId,pageToken=null){
 if(!(await context.vault.credential(context.binding))?.value.scope?.split(' ').includes(tasksScope))throw new DomainError('TASKS_NOT_CONNECTED',409);
 externalId(listId);const snapshot=await context.repository.read();
 const pinned=snapshot.state.Relations.find(r=>!r.deleted_at&&r.target_type==='google_task');if(pinned&&JSON.parse(pinned.target_id).listId!==listId)throw new DomainError('TASKS_LIST_LOCKED',409);
 const page=await new GoogleTasksRepository(context.google).tasks(listId,pageToken);
 const items=(page.items??[]).filter(r=>!r.deleted).map(remote=>{externalId(remote.id);let supported=true;try{remoteTask(remote);tasksEtag(remote.etag);if(remote.status==='completed'&&!Number.isFinite(Date.parse(remote.completed)))supported=false;}catch{supported=false;}const linked=snapshot.state.Relations.some(r=>!r.deleted_at&&r.target_type==='google_task'&&(()=>{const v=JSON.parse(r.target_id);return v.listId===listId&&v.taskId===remote.id;})());return {id:remote.id,title:String(remote.title??''),status:remote.status,etag:remote.etag,supported,linked};});
 return {items,nextPageToken:page.nextPageToken??null};
}
export async function importGoogleTask(context,input){
 if(!input||Object.keys(input).some(k=>!['operationId','taskId','expectedVersion','listId','remoteTaskId','expectedRemoteEtag'].includes(k))||!validateUuid(input.operationId)||!validateUuid(input.taskId)||input.expectedVersion!==0)throw new DomainError('VALIDATION',400);
 externalId(input.listId);externalId(input.remoteTaskId);tasksEtag(input.expectedRemoteEtag);
 const lane='workspace:'+context.binding,hash=requestHash({kind:'google-task-import',...input}),claim=await claimWorkspace(context.control,context.binding,input.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true};if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 let submitted=false;
 try{
 if(!(await context.vault.credential(context.binding))?.value.scope?.split(' ').includes(tasksScope))throw new DomainError('TASKS_NOT_CONNECTED',409);
 const binding=(await context.vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${context.binding} AND stage='ready'`)[0];if(!binding)throw new DomainError('WORKSPACE_NOT_READY',409);if(binding.manual_paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
 const snapshot=await context.repository.read();for(const relation of snapshot.state.Relations.filter(r=>!r.deleted_at&&r.target_type==='google_task')){const v=JSON.parse(relation.target_id);if(v.listId!==input.listId)throw new DomainError('TASKS_LIST_LOCKED',409);if(v.taskId===input.remoteTaskId)throw new DomainError('TASKS_ALREADY_LINKED',409);}
 const remote=await new GoogleTasksRepository(context.google).get(input.listId,input.remoteTaskId);if(remote.id!==input.remoteTaskId)throw new DomainError('TASKS_REMOTE_UNAVAILABLE',404);if(tasksEtag(remote.etag)!==input.expectedRemoteEtag)throw new DomainError('TASKS_REMOTE_CONFLICT',412);const value=remoteTask(remote);
 if(value.status==='completed'&&!Number.isFinite(Date.parse(remote.completed)))throw new DomainError('TASKS_UNSUPPORTED',422);
 const now=new Date().toISOString(),command={operationId:input.operationId,table:'Tasks',action:'import_google_task',id:input.taskId,expectedVersion:0,data:{title:value.title,description:value.notes,due_date:value.date,status:value.status==='completed'?'done':'todo',completed_at:value.status==='completed'?remote.completed:null}},created=executeCommand(snapshot.state,command,now,{integration:true});
 const local=localTask(created.state.Tasks.find(r=>r.id===input.taskId));if(taskHash(local)!==taskHash(value))throw new DomainError('TASKS_UNSUPPORTED',422);
 const linked=executeCommand(created.state,{operationId:input.operationId,table:'Relations',action:'create',id:derivedOperation(input.operationId,'google-task-import-link'),expectedVersion:0,data:{source_type:'task',source_id:input.taskId,target_type:'google_task',target_id:JSON.stringify({listId:input.listId,taskId:remote.id,etag:remote.etag,localHash:taskHash(local),remoteHash:taskHash(value)}),relation_kind:'reference'}},now,{integration:true});
 const changes=[...created.changes,...linked.changes];await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;
 await context.repository.commit(snapshot,changes,operationMarkers(changes,command,hash,now),input.operationId,now);await context.control.finishKnownTerminal(lane,input.operationId,claim.capability);
 return {status:200,importedTaskId:input.taskId,snapshot:publicSnapshot({...snapshot,state:linked.state},context.pointer)};
 }catch(error){if(submitted&&!(error instanceof DomainError||error.outcomeKnown))return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};await context.control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:error.status??error.httpStatus??503});if(error.httpStatus===404)throw new DomainError('TASKS_REMOTE_REMOVED',409);throw error;}
}
