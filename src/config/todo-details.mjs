import {DateTime,IANAZone} from 'luxon';
export function normalizeTodoSchedule(value,timeZone){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['date','time'].includes(key)))throw Error('INVALID_DEADLINE');
 if(typeof timeZone!=='string'||!IANAZone.isValidZone(timeZone))throw Error('INVALID_TIMEZONE');
 const date=value.date===''?null:value.date??null,time=value.time===''?null:value.time??null;
 if(date!==null&&(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!DateTime.fromISO(date,{zone:timeZone}).isValid||DateTime.fromISO(date,{zone:timeZone}).toISODate()!==date))throw Error('INVALID_DEADLINE');
 if(time!==null){
  if(!date||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('INVALID_DEADLINE');
  const local=date+'T'+time,dt=DateTime.fromISO(local,{zone:timeZone});
  if(!dt.isValid||dt.toFormat("yyyy-MM-dd'T'HH:mm")!==local)throw Error('NONEXISTENT_LOCAL_TIME');
  if(dt.getPossibleOffsets().length!==1)throw Error('AMBIGUOUS_LOCAL_TIME');
 }
 return {date,time,timeZone};
}
export function todoSchedule(relations,task){
 const relation=relations.find(row=>!row.deleted_at&&row.source_type==='task'&&row.source_id===task.id&&row.target_type==='task_schedule');
 if(relation)try{const parsed=JSON.parse(relation.target_id);if(parsed.date===(task.due_date??null))return parsed;}catch{}
 return {date:task.due_date??null,time:null,timeZone:null};
}
export function todoParentId(relations,id){return relations.find(row=>!row.deleted_at&&row.source_type==='task'&&row.source_id===id&&row.target_type==='task'&&row.relation_kind==='todo_parent')?.target_id??null;}
export function todoDeadlineInstant(schedule){return schedule.date&&schedule.time?DateTime.fromISO(schedule.date+'T'+schedule.time,{zone:schedule.timeZone}).toISO({suppressMilliseconds:true}):null;}
