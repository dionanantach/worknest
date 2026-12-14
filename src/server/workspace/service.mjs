import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { validateUuid } from '../schema.ts';
import { executeCommand,operationMarkers,DomainError } from './domain.mjs';
import { publicSnapshot } from './sheets.mjs';
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value);}
export function derivedOperation(operation,label){const h=createHash('sha256').update(JSON.stringify([operation,label])).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;}
export function requestHash(value){return createHash('sha256').update(canonical(value)).digest('hex');}
export async function claimWorkspace(control,binding,operationId,hash){
 const started=performance.now();let queued=false;
 let claim=await control.claim('workspace:'+binding,operationId,hash);
 for(let attempt=0;claim.status==='frozen'&&attempt<80;attempt++){queued=true;await delay(100);claim=await control.claim('workspace:'+binding,operationId,hash);}
 if(claim.status==='frozen')throw new DomainError('WORKSPACE_BUSY',423);
 return {...claim,admissionMs:performance.now()-started,queueWaitMs:queued?performance.now()-started:0};
}
export async function mutateWorkspace({vault,control,repository,pointer,binding,command,integration=false}){
 if(!command||!validateUuid(command.operationId)||Object.keys(command).some(k=>!['operationId','table','action','id','expectedVersion','data'].includes(k)))throw new DomainError('VALIDATION',400);
 const lane='workspace:'+binding,hash=requestHash(command),claim=await claimWorkspace(control,binding,command.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);
 if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true,resultingVersion:claim.result.resultingVersion};
 if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:command.operationId};
 let submitted=false;
 try{
  const current=(await vault.sql`SELECT manual_paused FROM pw_control.bindings WHERE binding=${binding}`)[0];
  if(!current)throw new DomainError('WORKSPACE_UNAVAILABLE',404);
  const snapshot=await repository.read();
  if(command.action==='pause'||command.action==='resume'){
   if(command.table!=='Workspace'||command.expectedVersion!==1)throw new DomainError('VALIDATION',400);
   await vault.sql`UPDATE pw_control.bindings SET manual_paused=${command.action==='pause'} WHERE binding=${binding}`;
   await control.finishKnownTerminal(lane,command.operationId,claim.capability);
   return {status:200,snapshot:publicSnapshot(snapshot,{...pointer,manual_paused:command.action==='pause'})};
  }
  if(current.manual_paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
  const now=new Date().toISOString(),result=executeCommand(snapshot.state,command,now,{integration}),markers=operationMarkers(result.changes,command,hash,now);
  await control.submitted(lane,command.operationId,claim.capability);submitted=true;
  await repository.commit(snapshot,result.changes,markers,command.operationId,now);
  await control.finishKnownTerminal(lane,command.operationId,claim.capability,{resultingVersion:result.resultingVersion});
  return {status:200,snapshot:publicSnapshot({...snapshot,state:result.state},pointer),resultingVersion:result.resultingVersion,metrics:{admissionMs:claim.admissionMs,queueWaitMs:claim.queueWaitMs}};
 }catch(error){
  if(!submitted||error instanceof DomainError||error?.outcomeKnown){
   const status=error instanceof DomainError?error.status:error?.httpStatus??503;
   await control.finishKnownTerminal(lane,command.operationId,claim.capability,{httpStatus:status});
   if(error instanceof DomainError)throw error;
   const dependencyCodes={401:'RECONNECT_REQUIRED',403:'PERMISSION_REQUIRED',404:'WORKSPACE_UNAVAILABLE',429:'RATE_LIMITED'};
   throw new DomainError(error.appCode??dependencyCodes[status]??'DEPENDENCY_UNAVAILABLE',[401,403,404,429].includes(status)?status:503);
  }
  return {status:202,code:'WRITE_OUTCOME_UNKNOWN',operationId:command.operationId};
 }
}
