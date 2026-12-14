import { validateUuid } from '../schema.ts';
import { DomainError,executeCommand,operationMarkers } from '../workspace/domain.mjs';
import { claimWorkspace,requestHash,mutateWorkspace,derivedOperation } from '../workspace/service.mjs';
import { CalendarRepository } from './repository.mjs';
import { eventId,etag,validateEventInput,supportedEvent,publicEvent } from './validation.mjs';
export const calendarScope='https://www.googleapis.com/auth/calendar.events.owned';
export async function calendarGrant(vault,binding){const credential=await vault.credential(binding);return !!credential?.value.scope?.split(' ').includes(calendarScope);}
export async function calendarConnection(context,enabled,{operationId,expectedVersions}={}){
 if(!validateUuid(operationId)||!expectedVersions)throw new DomainError('VALIDATION',400);
 if(typeof enabled!=='boolean')throw new DomainError('VALIDATION',400);if(enabled&&!await calendarGrant(context.vault,context.binding))throw new DomainError('CALENDAR_NOT_CONNECTED',409);
 const command={operationId,table:'Settings',action:'calendar_connection',id:'calendar_enabled',expectedVersion:expectedVersions.calendar_enabled,data:{enabled,calendarIdVersion:expectedVersions.calendar_id}};
 return mutateWorkspace({...context,command,integration:true});
}
export async function requireCalendar(context){
 if(!await calendarGrant(context.vault,context.binding))throw new DomainError('CALENDAR_NOT_CONNECTED',409);
 const settings=(await context.repository.readSettings()).state.Settings;
 if(!JSON.parse(settings.find(r=>r.key==='calendar_enabled').value_json))throw new DomainError('CALENDAR_DISABLED',409);
 return new CalendarRepository(context.google,context.pointer.environment);
}
export async function mutateCalendar(context,command){
 const {vault,control,binding,pointer}=context;
 if(!command||!validateUuid(command.operationId)||Object.keys(command).some(k=>!['operationId','action','eventId','expectedVersion','expectedEtag','data','taskId','expectedTaskVersion'].includes(k))||!['create','update','delete'].includes(command.action))throw new DomainError('VALIDATION',400);
 const repository=await requireCalendar(context),hash=requestHash({kind:'calendar',...command}),lane='workspace:'+binding;
 const id=command.action==='create'?'a'+command.operationId.replaceAll('-',''):eventId(command.eventId);
 if(command.action==='create'&&command.expectedVersion!==0)throw new DomainError('EXPECTED_VERSION_REQUIRED',400);
 if(command.action!=='create')etag(command.expectedEtag);
 const data=command.action==='delete'?null:validateEventInput(command.data);
 await vault.sql`INSERT INTO pw_control.external_operations(binding,operation,kind,request_hash,external_id,entity_id,stage) VALUES(${binding},${command.operationId},'calendar',${hash},${id},${command.taskId??null},'planned') ON CONFLICT DO NOTHING`;
 const journal=(await vault.sql`SELECT * FROM pw_control.external_operations WHERE binding=${binding} AND operation=${command.operationId}`)[0];if(journal.kind!=='calendar'||journal.request_hash!==hash)throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 const claim=await claimWorkspace(control,binding,command.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true,eventId:id};
 if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:command.operationId};
 let submitted=false,eventCreated=false,createdResult,linkSnapshot,linkCommand;
 try{
  const paused=(await vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${binding}`)[0]?.manual_paused;if(paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
  if(command.taskId){
   if(command.action!=='create'||!validateUuid(command.taskId)||!Number.isSafeInteger(command.expectedTaskVersion))throw new DomainError('VALIDATION',400);
   linkSnapshot=await context.repository.read();const task=linkSnapshot.state.Tasks.find(t=>t.id===command.taskId&&!t.deleted_at);if(!task)throw new DomainError('NOT_FOUND',404);if(task.version!==command.expectedTaskVersion)throw new DomainError('CONFLICT',409);
   linkCommand={operationId:command.operationId,table:'Relations',action:'create',id:derivedOperation(command.operationId,'task-link'),expectedVersion:0,data:{source_type:'task',source_id:task.id,target_type:'calendar_event',target_id:JSON.stringify({calendar_id:'primary',event_id:id}),relation_kind:'reference'}};
   executeCommand(linkSnapshot.state,linkCommand,new Date().toISOString(),{integration:true});
  }
  if(command.action!=='create'){
   await registeredEvent(context,id);
   const current=await repository.get(id);
   if(!supportedEvent(current))throw new DomainError('CALENDAR_EVENT_READ_ONLY',422);
   if((current.extendedProperties?.private?.pw_app!=='personal-workspace'||current.extendedProperties?.private?.pw_env!==pointer.environment))throw new DomainError('EVENT_UNAVAILABLE',404);
  }
  await control.submitted(lane,command.operationId,claim.capability);submitted=true;
  const result=command.action==='create'?await repository.insert(id,data,command.operationId):command.action==='update'?await repository.update(id,data,command.expectedEtag):await repository.delete(id,command.expectedEtag);
  createdResult=result;eventCreated=command.action==='create';
  if(linkCommand){
   await vault.sql`UPDATE pw_control.external_operations SET stage='event_created',updated_at=now() WHERE binding=${binding} AND operation=${command.operationId}`;
   const now=new Date().toISOString(),linked=executeCommand(linkSnapshot.state,linkCommand,now,{integration:true});
   await context.repository.commit(linkSnapshot,linked.changes,operationMarkers(linked.changes,linkCommand,hash,now),command.operationId,now);
  }
  await vault.sql`UPDATE pw_control.external_operations SET stage='committed',updated_at=now() WHERE binding=${binding} AND operation=${command.operationId}`;
  await control.finishKnownTerminal(lane,command.operationId,claim.capability);
  return {status:200,eventId:id,...(result?{event:publicEvent(result)}:{})};
 }catch(error){
  if(!submitted||error instanceof DomainError||error?.outcomeKnown){
   const status=error instanceof DomainError?error.status:error?.httpStatus??503;
   try{
    if(eventCreated&&linkCommand)await vault.sql`UPDATE pw_control.external_operations SET stage='event_link_pending',updated_at=now() WHERE binding=${binding} AND operation=${command.operationId}`;
    await control.finishKnownTerminal(lane,command.operationId,claim.capability,{httpStatus:status});
   }catch{return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:command.operationId};}
   if(eventCreated&&linkCommand)return {status,code:'EVENT_SAVED_LINK_FAILED',event:publicEvent(createdResult),calendarOperationId:command.operationId,linkPending:true};
   if(status===412)throw new DomainError('CALENDAR_CONFLICT',412);if(error instanceof DomainError)throw error;throw new DomainError(status===401?'CALENDAR_RECONNECT_REQUIRED':status===403?'CALENDAR_PERMISSION_REQUIRED':status===404?'EVENT_UNAVAILABLE':'DEPENDENCY_UNAVAILABLE',[401,403,404,429].includes(status)?status:503);
  }
  return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:command.operationId};
 }
}
export async function completeEventLink(context,input){
 if(!validateUuid(input.calendarOperationId)||!validateUuid(input.operationId))throw new DomainError('VALIDATION',400);
 const j=(await context.vault.sql`SELECT * FROM pw_control.external_operations WHERE binding=${context.binding} AND operation=${input.calendarOperationId}`)[0];
 if(!j||j.kind!=='calendar'||!j.entity_id||!j.external_id||!['event_link_pending','committed'].includes(j.stage))throw new DomainError('EVENT_LINK_NOT_READY',409);
 const calendar=await requireCalendar(context),event=await calendar.get(j.external_id);
 if((event.extendedProperties?.private?.pw_app!=='personal-workspace'||event.extendedProperties?.private?.pw_env!==context.pointer.environment))throw new DomainError('EVENT_UNAVAILABLE',404);
 const snapshot=await context.repository.read(),targetId=JSON.stringify({calendar_id:'primary',event_id:event.id});
 if(snapshot.state.Relations.some(r=>!r.deleted_at&&r.source_type==='task'&&r.source_id===j.entity_id&&r.target_type==='calendar_event'&&r.target_id===targetId))return {status:200,replayed:true};
 const command={operationId:input.operationId,table:'Relations',action:'create',id:derivedOperation(input.calendarOperationId,'task-link'),expectedVersion:0,data:{source_type:'task',source_id:j.entity_id,target_type:'calendar_event',target_id:targetId,relation_kind:'reference'}};
 const result=await mutateWorkspace({...context,command,integration:true});if(result.status===200)await context.vault.sql`UPDATE pw_control.external_operations SET stage='committed',updated_at=now() WHERE binding=${context.binding} AND operation=${input.calendarOperationId}`;return result;
}

export async function registeredEvent(context,id){
 eventId(id);if(context.pointer.environment==='production')return;
 const rows=await context.vault.sql`SELECT operation FROM pw_control.external_operations WHERE binding=${context.binding} AND kind='calendar' AND external_id=${id} AND stage IN ('committed','event_created','event_link_pending') LIMIT 1`;
 if(rows.length)return;
 // Journals expire and app-data deletion intentionally removes links. Recover authorization
 // from a positive, exact app marker on the user's primary source, never an arbitrary event GET.
 if(!/^a[0-9a-f]{32}$/.test(id))throw new DomainError('EVENT_UNAVAILABLE',404);
 const h=id.slice(1),operation=`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
 if(!validateUuid(operation))throw new DomainError('EVENT_UNAVAILABLE',404);
 const query=new URLSearchParams({maxResults:'2',fields:'items(id,extendedProperties),nextPageToken'});for(const value of ['pw_app=personal-workspace','pw_env='+context.pointer.environment,'pw_operation='+operation])query.append('privateExtendedProperty',value);
 const source=await context.google.request('calendar','calendars/primary/events?'+query);
 const marker=source.items?.[0]?.extendedProperties?.private;
 if(source.nextPageToken||source.items?.length!==1||source.items[0].id!==id||marker?.pw_app!=='personal-workspace'||marker?.pw_env!==context.pointer.environment||marker?.pw_operation!==operation)throw new DomainError('EVENT_UNAVAILABLE',404);
}
