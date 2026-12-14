import {createHash} from 'node:crypto';
import {DomainError,dateOnly} from '../workspace/domain.mjs';
export const tasksScope='https://www.googleapis.com/auth/tasks';
export const tasksLinkType='google_task';
export function externalId(value){if(typeof value!=='string'||!value||value.length>1024||!/^[A-Za-z0-9_@.=-]+$/.test(value))throw new DomainError('VALIDATION',400);return value;}
export function tasksEtag(value){if(typeof value!=='string'||value.length>1024||!/^"[^"\r\n]+"$/.test(value))throw new DomainError('TASKS_VERSION_UNAVAILABLE',409);return value;}
export function localTask(row){if(row.deleted_at||row.status==='cancelled')throw new DomainError('TASKS_TASK_UNAVAILABLE',409);return {title:row.title,notes:row.description??'',date:row.due_date??null,status:row.status==='done'?'completed':'needsAction'};}
export function remoteTask(task){
 if(task.deleted)throw new DomainError('TASKS_REMOTE_REMOVED',409);
 if(task.parent||task.assignmentInfo)throw new DomainError('TASKS_UNSUPPORTED',422);
 if(typeof task.title!=='string'||!task.title.trim()||task.title.length>200||typeof(task.notes??'')!=='string'||(task.notes??'').length>2000||!['needsAction','completed'].includes(task.status))throw new DomainError('TASKS_UNSUPPORTED',422);
 const date=task.due?dateOnly(task.due.slice(0,10)):null;
 return {title:task.title.trim(),notes:task.notes??'',date,status:task.status};
}
export function taskHash(value){return createHash('sha256').update(JSON.stringify([value.title,value.notes,value.date,value.status])).digest('hex');}
export function taskBody(value){return {title:value.title,notes:value.notes,due:value.date?value.date+'T00:00:00.000Z':null,status:value.status,...(value.status==='needsAction'?{completed:null}:{})};}
export function syncDirection(local,remote,link,resolution='auto'){
 if(resolution==='workspace')return 'push';if(resolution==='google')return 'pull';
 const a=taskHash(local),b=taskHash(remote);if(a===b)return 'same';
 const localChanged=a!==link.localHash,remoteChanged=b!==link.remoteHash;
 if(localChanged&&remoteChanged)throw new DomainError('TASKS_SYNC_CONFLICT',409);
 return localChanged?'push':remoteChanged?'pull':'same';
}
export function linkedTask(state,id){const relation=state.Relations.find(r=>!r.deleted_at&&r.source_type==='task'&&r.source_id===id&&r.target_type===tasksLinkType);return relation?{relation,value:JSON.parse(relation.target_id)}:null;}
