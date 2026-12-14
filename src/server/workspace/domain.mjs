import {normalizeTodoSchedule} from '../../config/todo-details.mjs';
import { accentPresets } from '../../config/accent-presets.mjs';
import { avatarPresets } from '../../config/avatar-presets.mjs';
import {repeatRules,nextRepeatDate} from '../../config/task-recurrence.mjs';
import { randomUUID,createHash } from 'node:crypto';
import { validateUuid } from '../schema.ts';
export class DomainError extends Error {constructor(code,status=422,details){super(code);this.code=code;this.status=status;this.details=details;}}
const deadlineCode=error=>['INVALID_DEADLINE','INVALID_TIMEZONE','NONEXISTENT_LOCAL_TIME','AMBIGUOUS_LOCAL_TIME'].includes(error?.message)?error.message:'INVALID_DEADLINE';
const fail=(code='VALIDATION',status=422,details)=>{throw new DomainError(code,status,details);};
const text=(v,max,required=false)=>{if(v===null||v===undefined||v===''){if(required)fail();return null;}if(typeof v!=='string'||v.length>max||required&&!v.trim())fail();return required?v.trim():v;};
const choice=(v,values)=>{if(!values.includes(v))fail();return v;};
const integer=(v,min=0)=>{if(!Number.isSafeInteger(v)||v<min)fail();return v;};
export function dateOnly(v){if(v===null||v===undefined||v==='')return null;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail();return v;}
const uuid=(v,optional=false)=>{if(optional&&(v===null||v===undefined||v===''))return null;if(!validateUuid(v))fail();return v;};
const bool=v=>{if(typeof v!=='boolean')fail();return v;};
export function safeHttps(value){try{const u=new URL(value);return typeof value==='string'&&value.length<=2048&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export const coreTables=['Areas','Projects','Tasks','Subtasks','DailyFocus','Documents','Relations','Notes','DailyLogs','QuickLinks','Reflections'];
export const limits={Areas:100,Projects:500,Tasks:5000,Subtasks:5000,DailyFocus:5000,Documents:1000,Relations:10000,Notes:1000,DailyLogs:5000,QuickLinks:500,Reflections:5000};
export const defaults={
 Notes:{area_id:null,project_id:null,title:'',content:'',is_pinned:false},
 DailyLogs:{date:null,area_id:null,project_id:null,title:'',activity:'',result:null,obstacles:null,learning:null},
 QuickLinks:{area_id:null,title:'',url:'',icon:'ExternalLink',sort_order:0},
 Reflections:{date:null,accomplishment:null,obstacles:null,next_action:null},
 Areas:{name:'',description:null,color:'terracotta',icon:'Layers3',status:'active'},
 Projects:{area_id:null,name:'',description:null,status:'planned',start_date:null,due_date:null},
 Tasks:{area_id:null,project_id:null,title:'',description:null,priority:'normal',status:'todo',start_date:null,due_date:null,completed_at:null,sort_order:0},
 Relations:{source_type:'task',source_id:null,target_type:'document',target_id:null,relation_kind:'reference'},
 Documents:{area_id:null,project_id:null,drive_file_id:null,name:'',mime_type:null,url:'',source_type:'external_link',tags_json:'[]',is_favorite:false,availability:'link_only'},
 Subtasks:{task_id:null,title:'',is_completed:false,sort_order:0},DailyFocus:{date:null,task_id:null,sort_order:0},
};
function reference(state,table,id,{picker=false}={}){
 if(!id)return null;if(!Array.isArray(state[table]))fail('REFERENCE_UNAVAILABLE');const row=state[table].find(r=>r.id===id&&!r.deleted_at);
 if(!row||picker&&['archived','cancelled'].includes(row.status))fail('REFERENCE_UNAVAILABLE');return row;
}
function validateRecord(table,row,state,previous){
 uuid(row.id);integer(row.version,1);
 if(table==='Areas'){row.name=text(row.name,100,true);row.description=text(row.description,2000);choice(row.color,['terracotta','forest','blue']);choice(row.icon,['Layers3','BookOpen','Leaf','FolderKanban','Target']);choice(row.status,['active','archived']);}
 if(table==='Projects'){
  row.area_id=uuid(row.area_id,true);reference(state,'Areas',row.area_id,{picker:!previous||previous.area_id!==row.area_id});row.name=text(row.name,200,true);row.description=text(row.description,2000);choice(row.status,['planned','active','on_hold','completed','archived']);
  if(previous?.area_id!==row.area_id&&['Notes','DailyLogs','Documents','Tasks'].some(tab=>state[tab]?.some(t=>!t.deleted_at&&t.project_id===row.id&&t.area_id&&row.area_id&&t.area_id!==row.area_id)))fail('PROJECT_AREA_HAS_TASKS',409);
 }
 if(table==='Tasks'){
  row.area_id=uuid(row.area_id,true);row.project_id=uuid(row.project_id,true);
  const project=reference(state,'Projects',row.project_id,{picker:!previous||previous.project_id!==row.project_id});
  if(project?.area_id){if(row.area_id&&row.area_id!==project.area_id)fail('PROJECT_AREA_MISMATCH');row.area_id=project.area_id;}
  reference(state,'Areas',row.area_id,{picker:!previous||previous.area_id!==row.area_id});row.title=text(row.title,200,true);row.description=text(row.description,2000);choice(row.priority,['low','normal','high']);choice(row.status,['todo','in_progress','done','cancelled']);integer(row.sort_order);
 }
 if(table==='Projects'||table==='Tasks'){row.start_date=dateOnly(row.start_date);row.due_date=dateOnly(row.due_date);if(row.start_date&&row.due_date&&row.due_date<row.start_date)fail('DATE_ORDER');}
 if(['Notes','DailyLogs','QuickLinks'].includes(table)){
  row.area_id=uuid(row.area_id,true);row.title=text(row.title,200,true);
  if(table!=='QuickLinks'){row.project_id=uuid(row.project_id,true);const project=reference(state,'Projects',row.project_id,{picker:!previous||previous.project_id!==row.project_id});if(project?.area_id){if(row.area_id&&row.area_id!==project.area_id)fail('PROJECT_AREA_MISMATCH');row.area_id=project.area_id;}}
  reference(state,'Areas',row.area_id,{picker:!previous||previous.area_id!==row.area_id});
 }
 if(table==='Notes'){if(typeof row.content!=='string'||row.content.length>10000)fail();bool(row.is_pinned);}
 if(table==='DailyLogs'){row.date=dateOnly(row.date);if(!row.date)fail();row.activity=text(row.activity,2000,true);for(const key of ['result','obstacles','learning'])row[key]=text(row[key],2000);}
 if(table==='QuickLinks'){if(!safeHttps(row.url))fail('INVALID_URL');choice(row.icon,['ExternalLink','BookOpen','Globe','Link','Folder']);integer(row.sort_order);}
 if(table==='Reflections'){
  row.date=dateOnly(row.date);if(!row.date)fail();for(const key of ['accomplishment','obstacles','next_action'])row[key]=text(row[key],2000);
  if(!['accomplishment','obstacles','next_action'].some(key=>row[key]?.trim()))fail('REFLECTION_EMPTY');
  if(state.Reflections.some(r=>r.id!==row.id&&!r.deleted_at&&r.date===row.date))fail('REFLECTION_EXISTS',409);
 }
 if(table==='Relations'){
  const sourceTables={document:'Documents',quick_link:'QuickLinks',task:'Tasks',project:'Projects',area:'Areas',note:'Notes',daily_log:'DailyLogs'},targetTables={document:'Documents',note:'Notes',task:'Tasks',project:'Projects'};
  choice(row.source_type,Object.keys(sourceTables));choice(row.target_type,[...Object.keys(targetTables),'calendar_event','task_schedule','drive_item','google_task','task_cancelled']);choice(row.relation_kind,['attachment','reference','todo_parent']);uuid(row.source_id);
  const allowed=row.source_type==='document'?['drive_item']:row.source_type==='quick_link'?['project']:row.source_type==='daily_log'?['document','note','task']:row.source_type==='task'?['document','calendar_event','task_schedule','google_task','task_cancelled','task']:['document'];if(!allowed.includes(row.target_type))fail('RELATION_NOT_ALLOWED');
  const endpoint=(table,id,historical)=>{const target=state[table]?.find(r=>r.id===id);if(!target||target.deleted_at&&!historical)fail('REFERENCE_UNAVAILABLE');};
  endpoint(sourceTables[row.source_type],row.source_id,previous?.source_type===row.source_type&&previous?.source_id===row.source_id);
  if(row.relation_kind==='todo_parent'&&(row.source_type!=='task'||row.target_type!=='task')||row.source_type==='task'&&row.target_type==='task'&&row.relation_kind!=='todo_parent')fail('RELATION_NOT_ALLOWED');
  if(row.target_type==='task_cancelled'){
   let value;try{value=JSON.parse(row.target_id);}catch{fail();}if(row.source_type!=='task'||row.relation_kind!=='reference'||Object.keys(value).join(',')!=='at'||typeof value.at!=='string'||Number.isNaN(Date.parse(value.at)))fail('INVALID_CANCELLED_TIMESTAMP');
   if(state.Relations.some(r=>r.id!==row.id&&!r.deleted_at&&r.source_id===row.source_id&&r.target_type==='task_cancelled'))fail('RELATION_EXISTS',409);row.target_id=JSON.stringify({at:value.at});
  }else if(row.target_type==='google_task'){

   let v;try{v=JSON.parse(row.target_id);}catch{fail();}
   if(row.source_type!=='task'||row.relation_kind!=='reference'||Object.keys(v).sort().join(',')!=='etag,listId,localHash,remoteHash,taskId'||['listId','taskId'].some(k=>typeof v[k]!=='string'||!v[k]||v[k].length>1024||!/^[A-Za-z0-9_@.=-]+$/.test(v[k]))||typeof v.etag!=='string'||!/^"[^"\r\n]+"$/.test(v.etag)||v.etag.length>1024||['localHash','remoteHash'].some(k=>typeof v[k]!=='string'||! /^[a-f0-9]{64}$/.test(v[k])))fail('INVALID_GOOGLE_TASK_LINK');
   if(state.Relations.some(r=>r.id!==row.id&&!r.deleted_at&&r.target_type==='google_task'&&(()=>{const other=JSON.parse(r.target_id);return r.source_id===row.source_id||other.listId!==v.listId||other.taskId===v.taskId;})()))fail('GOOGLE_TASK_LINK_EXISTS',409);
   row.target_id=JSON.stringify({listId:v.listId,taskId:v.taskId,etag:v.etag,localHash:v.localHash,remoteHash:v.remoteHash});
  }else if(row.target_type==='drive_item'){

   let item;try{item=JSON.parse(row.target_id);}catch{fail();}if(Object.keys(item).sort().join(',')!=='fileId,mimeType,source'||item.source!=='workspace'&&!validateUuid(item.source)||typeof item.fileId!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(item.fileId)||typeof item.mimeType!=='string'||!item.mimeType||item.mimeType.length>200||row.relation_kind!=='reference')fail('INVALID_DRIVE_SHORTCUT');row.target_id=JSON.stringify({source:item.source,fileId:item.fileId,mimeType:item.mimeType});
  }else if(row.target_type==='task_schedule'){
   if(row.source_type!=='task'||row.relation_kind!=='reference')fail('RELATION_NOT_ALLOWED');
   let value,normalized;try{value=JSON.parse(row.target_id);if(Object.keys(value).sort().join(',')!=='date,time,timeZone')throw Error();normalized=normalizeTodoSchedule({date:value.date,time:value.time},value.timeZone);}catch(error){fail(deadlineCode(error));}
   if(normalized.date!==(state.Tasks.find(task=>task.id===row.source_id)?.due_date??null))fail('DEADLINE_DATE_MISMATCH');row.target_id=JSON.stringify(normalized);
  }else if(row.target_type==='calendar_event'){let value;try{value=JSON.parse(row.target_id);}catch{fail();}if(value.calendar_id!=='primary'||typeof value.event_id!=='string'||!/^[0-9a-v]{5,1024}$/.test(value.event_id)||Object.keys(value).sort().join(',')!=='calendar_id,event_id')fail('INVALID_EVENT_ID');row.target_id=JSON.stringify({calendar_id:'primary',event_id:value.event_id});}
  else{uuid(row.target_id);endpoint(targetTables[row.target_type],row.target_id,previous?.target_type===row.target_type&&previous?.target_id===row.target_id);if(row.source_type===row.target_type&&row.source_id===row.target_id)fail('RELATION_NOT_ALLOWED');}
  if(row.target_type==='task_schedule'||row.relation_kind==='todo_parent'){
   if(state.Relations.some(r=>r.id!==row.id&&!r.deleted_at&&r.source_id===row.source_id&&r.source_type==='task'&&(row.target_type==='task_schedule'?r.target_type==='task_schedule':r.relation_kind==='todo_parent')))fail('RELATION_EXISTS',409);
   if(row.relation_kind==='todo_parent'&&(!previous||previous.source_id!==row.source_id||previous.target_id!==row.target_id||previous.relation_kind!==row.relation_kind)){const parents=new Map(state.Relations.filter(r=>r.id!==row.id&&!r.deleted_at&&r.source_type==='task'&&r.relation_kind==='todo_parent').map(r=>[r.source_id,r.target_id])),seen=new Set([row.source_id]);let parent=row.target_id;while(parent){if(seen.has(parent))fail('TODO_PARENT_CYCLE');seen.add(parent);parent=parents.get(parent);}}
  }
  if(state.Relations.some(r=>r.id!==row.id&&!r.deleted_at&&['source_type','source_id','target_type','target_id','relation_kind'].every(k=>r[k]===row[k])))fail('RELATION_EXISTS',409);
 }
 if(table==='Documents'){
  row.area_id=uuid(row.area_id,true);row.project_id=uuid(row.project_id,true);const project=reference(state,'Projects',row.project_id,{picker:!previous||previous.project_id!==row.project_id});
  if(project?.area_id){if(row.area_id&&row.area_id!==project.area_id)fail('PROJECT_AREA_MISMATCH');row.area_id=project.area_id;}reference(state,'Areas',row.area_id,{picker:!previous||previous.area_id!==row.area_id});
  row.name=text(row.name,200,true);if(!safeHttps(row.url))fail('INVALID_URL');choice(row.source_type,['app_upload','app_visible','external_link']);choice(row.availability,['available','link_only','inaccessible','missing','unknown']);bool(row.is_favorite);
  let tags;try{tags=JSON.parse(row.tags_json);}catch{fail();}if(!Array.isArray(tags)||tags.length>10||tags.some(t=>typeof t!=='string'||!t.trim()||t.length>32)||new Set(tags).size!==tags.length)fail('INVALID_TAGS');
  if(row.source_type==='external_link'){if(row.drive_file_id!==null||row.mime_type!==null||row.availability!=='link_only')fail('INVALID_LINK_METADATA');}
  else if(typeof row.drive_file_id!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(row.drive_file_id)||typeof row.mime_type!=='string'||row.mime_type.length>200||row.url!==`https://drive.google.com/file/d/${row.drive_file_id}/view`)fail('INVALID_FILE_METADATA');
  const shortcut=state.Relations.find(r=>!r.deleted_at&&r.source_type==='document'&&r.source_id===row.id&&r.target_type==='drive_item');if(shortcut){const item=JSON.parse(shortcut.target_id);if(state.Relations.some(r=>r.id!==shortcut.id&&!r.deleted_at&&r.source_type==='document'&&r.target_type==='drive_item'&&state.Documents.some(d=>d.id===r.source_id&&!d.deleted_at)&&(()=>{const other=JSON.parse(r.target_id);return other.source===item.source&&other.fileId===item.fileId;})()))fail('DOCUMENT_ALREADY_LINKED',409);}
  if(row.drive_file_id&&state.Documents.some(d=>d.id!==row.id&&!d.deleted_at&&d.drive_file_id===row.drive_file_id))fail('DOCUMENT_ALREADY_LINKED',409);
 }
 if(table==='Subtasks'){row.task_id=uuid(row.task_id);reference(state,'Tasks',row.task_id);row.title=text(row.title,200,true);bool(row.is_completed);integer(row.sort_order);}
 if(table==='DailyFocus'){
  row.date=dateOnly(row.date);if(!row.date)fail();row.task_id=uuid(row.task_id);reference(state,'Tasks',row.task_id,{picker:!previous||previous.task_id!==row.task_id});integer(row.sort_order);if(row.sort_order>2)fail('FOCUS_CAPACITY',409);
  const others=state.DailyFocus.filter(f=>f.id!==row.id&&!f.deleted_at&&f.date===row.date);
  if(others.length>=3)fail('FOCUS_CAPACITY',409);if(others.some(f=>f.task_id===row.task_id||f.sort_order===row.sort_order))fail('FOCUS_DUPLICATE',409);
 }
 return row;
}
export function validateCoreState(state){
 for(const table of coreTables){
  const seen=new Set();for(const row of state[table]){
   if(typeof row.id!=='string'||seen.has(row.id.toLowerCase()))fail('SCHEMA_REPAIR_REQUIRED');seen.add(row.id.toLowerCase());
   if(!validateUuid(row.id)||!Number.isSafeInteger(row.version)||row.version<1||!validateUuid(row.last_operation_id))fail('SCHEMA_REPAIR_REQUIRED');
   for(const key of ['created_at','updated_at'])if(typeof row[key]!=='string'||!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(row[key])||Number.isNaN(Date.parse(row[key])))fail('SCHEMA_REPAIR_REQUIRED');
   if(row.deleted_at&&(typeof row.deleted_at!=='string'||Number.isNaN(Date.parse(row.deleted_at))))fail('SCHEMA_REPAIR_REQUIRED');
   // Deleted children may reference a soft-deleted parent; retain them for controlled restore.
   if(!row.deleted_at)try{const normalized=validateRecord(table,{...row},state,row);if(Object.keys(defaults[table]).some(key=>normalized[key]!==row[key]))fail('SCHEMA_REPAIR_REQUIRED');}catch{fail('SCHEMA_REPAIR_REQUIRED');}
   if(table==='Tasks'&&((row.status==='done')!==!!row.completed_at||row.completed_at&&Number.isNaN(Date.parse(row.completed_at))))fail('SCHEMA_REPAIR_REQUIRED');
  }
 }
 const parents=new Map(state.Relations.filter(r=>!r.deleted_at&&r.source_type==='task'&&r.relation_kind==='todo_parent').map(r=>[r.source_id,r.target_id])),checked=new Set();for(const source of parents.keys()){let node=source;const path=new Set();while(node&&!checked.has(node)){if(path.has(node))fail('SCHEMA_REPAIR_REQUIRED');path.add(node);node=parents.get(node);}for(const id of path)checked.add(id);}

}
export function validateSetting(key,value,{integration=false}={}){
 switch(key){
  case 'calendar_enabled':if(!integration)fail('SETTING_NOT_EDITABLE');return bool(value);
  case 'calendar_id':if(!integration)fail('SETTING_NOT_EDITABLE');if(value!==null&&value!=='primary')fail();return value;
  case 'task_repeat_rules':try{return JSON.stringify(repeatRules(value));}catch{fail();}break;
  case 'task_view':return choice(value,['board','list']);
  case 'task_sort':return choice(value,['due','priority','title']);
  case 'sidebar_collapsed':return bool(value);
  case 'avatar_id':return choice(value,['initials',...avatarPresets.map(p=>p.id)]);
  case 'display_name':if(typeof value!=='string'||value.length>60||/[\x00-\x1f]/.test(value))fail();return value.trim();
  case 'notification_state':{
   if(typeof value!=='string'||value.length>60000)fail();let v;try{v=JSON.parse(value);}catch{fail();}
   const validId=id=>typeof id==='string'&&id.length>0&&id.length<=512&&!['__proto__','constructor','prototype'].includes(id);
   if(!v||Array.isArray(v)||Object.keys(v).sort().join(',')!=='read,snoozed'||!Array.isArray(v.read)||v.read.length>500||v.read.some(id=>!validId(id))||new Set(v.read).size!==v.read.length||!v.snoozed||typeof v.snoozed!=='object'||Array.isArray(v.snoozed)||Object.keys(v.snoozed).length>500||Object.entries(v.snoozed).some(([id,until])=>!validId(id)||!Number.isSafeInteger(until)||until<0||until>4000000000000))fail();return JSON.stringify(v);
  }
  case 'workspace_name':return text(value,80,true);
  case 'locale':return choice(value,['id-ID','en-US']);
  case 'timezone':try{if(typeof value!=='string'||value.length>80)fail();new Intl.DateTimeFormat('en',{timeZone:value});return value;}catch{fail();}break;
  case 'week_start':return choice(value,['monday','sunday']);
  case 'appearance':return choice(value,['light','dark','system']);
  case 'accent_preset':return choice(value,accentPresets.map(p=>p.id));
  default:fail('SETTING_NOT_EDITABLE');
 }
}
export function executeCommand(original,command,now=new Date().toISOString(),{integration=false,todoChange=false}={}){
 if(!command||typeof command!=='object'||!validateUuid(command.operationId))fail('VALIDATION',400);
 const state=structuredClone(original),changes=[];
 const {table,action,id,expectedVersion,data={}}=command;
 if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0)fail('EXPECTED_VERSION_REQUIRED',400);
 if(!data||typeof data!=='object'||Array.isArray(data))fail('VALIDATION',400);
 const change=(tab,row,kind)=>{changes.push({table:tab,row,action:kind});return row;};
 const audit=(row,kind,tab)=>{row.updated_at=now;row.version++;row.last_operation_id=command.operationId;return change(tab,row,kind);};
 const trackCancellation=(task,previous)=>{const rel=state.Relations.find(r=>!r.deleted_at&&r.source_type==='task'&&r.source_id===task.id&&r.target_type==='task_cancelled');if(task.status==='cancelled'&&!rel){if(state.Relations.length>=limits.Relations)fail('WORKSPACE_CAPACITY',409);const row={...defaults.Relations,id:randomUUID(),source_type:'task',source_id:task.id,target_type:'task_cancelled',target_id:JSON.stringify({at:previous?.status==='cancelled'?previous.updated_at:now}),relation_kind:'reference',created_at:now,updated_at:now,version:1,deleted_at:null,last_operation_id:command.operationId};validateRecord('Relations',row,state);state.Relations.push(row);change('Relations',row,'create');}else if(task.status!=='cancelled'&&rel){rel.deleted_at=now;audit(rel,'soft_delete','Relations');}};

 if(table==='Tasks'&&['create_todo','update_todo'].includes(action)){
  if(Object.keys(data).some(key=>!Object.keys(defaults.Tasks).includes(key)&&!['deadline','parentTaskId','timezoneVersion'].includes(key))||!Object.hasOwn(data,'deadline')||!Object.hasOwn(data,'parentTaskId'))fail();
  const timezoneRow=state.Settings?.find(row=>row.key==='timezone');if(data.timezoneVersion!==(timezoneRow?.version??0))fail('CONFLICT',409);let timeZone=JSON.parse(timezoneRow?.value_json??'"Asia/Makassar"');const previousSchedule=action==='update_todo'?state.Relations.find(row=>!row.deleted_at&&row.source_type==='task'&&row.source_id===id&&row.target_type==='task_schedule'):null;if(previousSchedule){const previous=JSON.parse(previousSchedule.target_id);if(data.deadline?.date===previous.date&&data.deadline?.time===previous.time)timeZone=previous.timeZone;}let schedule;
  try{schedule=normalizeTodoSchedule(data.deadline,timeZone);}catch(error){fail(deadlineCode(error));}
  const parentId=uuid(data.parentTaskId,true);if(parentId){if(parentId===id)fail('TODO_PARENT_CYCLE');reference(state,'Tasks',parentId,{picker:true});}
  if(data.due_date!==undefined&&data.due_date!==schedule.date)fail('DEADLINE_DATE_MISMATCH');
  const taskData=Object.fromEntries(Object.entries(data).filter(([key])=>!['deadline','parentTaskId','timezoneVersion'].includes(key)));taskData.due_date=schedule.date;
  let result=executeCommand(state,{...command,action:action==='create_todo'?'create':'update',data:taskData},now,{integration,todoChange:true});let next=result.state;const combined=[...result.changes];
  const mutateRelation=(relationCommand)=>{const result=executeCommand(next,{operationId:command.operationId,table:'Relations',...relationCommand},now,{integration:true});next=result.state;combined.push(...result.changes);};
  const current=next.Relations.find(row=>!row.deleted_at&&row.source_type==='task'&&row.source_id===id&&row.target_type==='task_schedule');
  mutateRelation({id:current?.id??randomUUID(),action:current?'update':'create',expectedVersion:current?.version??0,data:{source_type:'task',source_id:id,target_type:'task_schedule',target_id:JSON.stringify(schedule),relation_kind:'reference'}});
  const parent=next.Relations.find(row=>!row.deleted_at&&row.source_type==='task'&&row.source_id===id&&row.relation_kind==='todo_parent');
  if(parentId)mutateRelation({id:parent?.id??randomUUID(),action:parent?'update':'create',expectedVersion:parent?.version??0,data:{source_type:'task',source_id:id,target_type:'task',target_id:parentId,relation_kind:'todo_parent'}});
  else if(parent)mutateRelation({id:parent.id,action:'delete',expectedVersion:parent.version,data:{}});
  return {state:next,changes:combined,resultingVersion:result.resultingVersion};
 }
 if(table==='Settings'){
  if(action==='calendar_connection'){
   if(!integration||id!=='calendar_enabled'||typeof data.enabled!=='boolean'||!Number.isSafeInteger(data.calendarIdVersion))fail('SETTING_NOT_EDITABLE',403);
   const enabled=state.Settings.find(r=>r.key==='calendar_enabled'),calendarId=state.Settings.find(r=>r.key==='calendar_id');if(!enabled||!calendarId)fail('SCHEMA_REPAIR_REQUIRED');
   if(enabled.version!==expectedVersion||calendarId.version!==data.calendarIdVersion)fail('CONFLICT',409);
   enabled.value_json=JSON.stringify(data.enabled);calendarId.value_json=JSON.stringify(data.enabled?'primary':null);
   for(const row of [enabled,calendarId]){row.updated_at=now;row.version++;row.last_operation_id=command.operationId;change(table,row,'update');}
   return {state,changes,resultingVersion:enabled.version};
  }
  if(Object.keys(data).some(k=>k!=='value'))fail();
  if(id==='task_repeat_rules'){let rules;try{rules=repeatRules(data.value);}catch{fail();}for(const rule of rules)if(rule.enabled&&!state.Tasks.some(row=>row.id===rule.taskId&&!row.deleted_at&&row.status!=='cancelled'))fail('REFERENCE_UNAVAILABLE');}
  if(action==='upsert'){
   if(!['display_name','notification_state','avatar_id','task_view','task_sort','sidebar_collapsed','task_repeat_rules'].includes(id)||expectedVersion!==0)fail('SETTING_NOT_EDITABLE');
   if(state.Settings.some(row=>row.key===id))fail('CONFLICT',409);if(state.Settings.length>=1000)fail('WORKSPACE_CAPACITY',409);
   const row={key:id,value_json:JSON.stringify(validateSetting(id,data.value)),updated_at:now,version:1,last_operation_id:command.operationId};state.Settings.push(row);change(table,row,'create');return {state,changes,resultingVersion:1};
  }
  if(action!=='update')fail();const row=state.Settings.find(r=>r.key===id);if(!row)fail('NOT_FOUND',404);
  if(row.version!==expectedVersion)fail('CONFLICT',409,{version:row.version});row.value_json=JSON.stringify(validateSetting(id,data.value,{integration}));row.updated_at=now;row.version++;row.last_operation_id=command.operationId;change(table,row,'update');return {state,changes,resultingVersion:row.version};
 }
 if(!coreTables.includes(table))fail('TABLE_UNAVAILABLE',400);
 if(table==='Tasks'&&action==='generate_recurring'){
  uuid(id);if(Object.keys(data).length)fail();const setting=state.Settings.find(row=>row.key==='task_repeat_rules');if(!setting||setting.version!==expectedVersion)fail('CONFLICT',409);
  const rules=repeatRules(JSON.parse(setting.value_json)),zone=JSON.parse(state.Settings.find(row=>row.key==='timezone')?.value_json??'"Asia/Makassar"'),today=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));let created=0,touched=false;
  for(const rule of rules){if(!rule.enabled||rule.nextDate>today)continue;const template=state.Tasks.find(row=>row.id===rule.taskId&&!row.deleted_at&&row.status!=='cancelled'),project=template?.project_id?state.Projects.find(row=>row.id===template.project_id&&!row.deleted_at&&row.status!=='archived'):null,area=template?.area_id?state.Areas.find(row=>row.id===template.area_id&&!row.deleted_at&&row.status!=='archived'):null;
   if(!template||template.project_id&&!project||template.area_id&&!area){rule.enabled=false;touched=true;continue;}
   while(rule.nextDate<=today&&created<100){const digest=createHash('sha256').update(JSON.stringify(['task-repeat',rule.id,rule.nextDate])).digest('hex'),taskId=`${digest.slice(0,8)}-${digest.slice(8,12)}-4${digest.slice(13,16)}-a${digest.slice(17,20)}-${digest.slice(20,32)}`;
    if(!state.Tasks.some(row=>row.id===taskId)){if(state.Tasks.length>=limits.Tasks)fail('WORKSPACE_CAPACITY',409);const row={...defaults.Tasks,id:taskId,area_id:template.area_id,project_id:template.project_id,title:template.title,description:template.description,priority:template.priority,status:'todo',due_date:rule.nextDate,created_at:now,updated_at:now,version:1,deleted_at:null,last_operation_id:command.operationId};validateRecord('Tasks',row,state);state.Tasks.push(row);change('Tasks',row,'create');created++;}
    rule.nextDate=nextRepeatDate(rule.nextDate,rule.frequency,rule.interval,rule.anchorDay);touched=true;
   }
  }
  if(touched){setting.value_json=JSON.stringify(JSON.stringify(rules));setting.updated_at=now;setting.version++;setting.last_operation_id=command.operationId;change('Settings',setting,'update');}
  return {state,changes,resultingVersion:setting.version};
 }
 if(table==='Tasks'&&action==='import_google_task'){
  if(!integration||expectedVersion!==0||Object.keys(data).some(k=>!['title','description','due_date','status','completed_at'].includes(k))||!['todo','done'].includes(data.status)||data.status==='done'&&(typeof data.completed_at!=='string'||Number.isNaN(Date.parse(data.completed_at)))||data.status!=='done'&&data.completed_at!==null)fail('VALIDATION',400);
  const {completed_at,...fields}=data,result=executeCommand(state,{...command,action:'create',data:fields},now,{integration:true});if(data.status==='done')result.state.Tasks.find(r=>r.id===id).completed_at=new Date(completed_at).toISOString();return result;
 }
 if(action==='create_drive_shortcut'){
  if(table!=='Documents'||!integration||expectedVersion!==0||Object.keys(data).some(k=>!['source','fileId','mimeType','name','url'].includes(k)))fail('VALIDATION',400);
  if(state.Relations.some(r=>!r.deleted_at&&r.source_type==='document'&&r.target_type==='drive_item'&&(()=>{const v=JSON.parse(r.target_id);return v.source===data.source&&v.fileId===data.fileId&&state.Documents.some(d=>d.id===r.source_id&&!d.deleted_at);})()))fail('DOCUMENT_ALREADY_LINKED',409);
  const doc=executeCommand(state,{...command,action:'create',data:{name:data.name,url:data.url,is_favorite:true}},now,{integration:true});
  const rel=executeCommand(doc.state,{...command,table:'Relations',action:'create',id:randomUUID(),data:{source_type:'document',source_id:id,target_type:'drive_item',target_id:JSON.stringify({source:data.source,fileId:data.fileId,mimeType:data.mimeType}),relation_kind:'reference'}},now,{integration:true});
  return {state:rel.state,changes:[...doc.changes,...rel.changes],resultingVersion:1};
 }
 if(action==='delete_many'){
  uuid(id);if(!['Tasks','Projects','Notes','QuickLinks','Documents'].includes(table)||expectedVersion!==0||Object.keys(data).some(key=>!['items',...(table==='Projects'?['detachReferences']:[])].includes(key))||!Array.isArray(data.items)||!data.items.length||data.items.length>100)fail('VALIDATION',400);
  if(new Set(data.items.map(item=>item?.id)).size!==data.items.length)fail('VALIDATION',400);
  const combined=[];
  if(data.detachReferences!==undefined){
   if(table!=='Projects'||!Array.isArray(data.detachReferences)||data.detachReferences.length>6500)fail('VALIDATION',400);
   const projectIds=new Set(data.items.map(item=>item.id)),tables=['Tasks','Notes','DailyLogs','Documents'];
   const references=tables.flatMap(tab=>state[tab].filter(row=>!row.deleted_at&&projectIds.has(row.project_id)).map(row=>({table:tab,row})));
   const supplied=new Map();
   for(const item of data.detachReferences){if(!item||!tables.includes(item.table)||Object.keys(item).some(key=>!['table','id','expectedVersion'].includes(key))||supplied.has(item.table+':'+item.id))fail('VALIDATION',400);uuid(item.id);integer(item.expectedVersion,1);supplied.set(item.table+':'+item.id,item);}
   if(references.length!==supplied.size||references.some(({table,row})=>supplied.get(table+':'+row.id)?.expectedVersion!==row.version))fail('CONFLICT',409);
   // Preserve content and area classification, detach only explicitly versioned project references.
   for(const {table:tab,row} of references){row.project_id=null;audit(row,'update',tab);}
   combined.push(...changes);
  }
  let next=state;
  for(const item of data.items){if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).some(key=>!['id','expectedVersion'].includes(key)))fail('VALIDATION',400);const result=executeCommand(next,{...command,action:'delete',id:item.id,expectedVersion:item.expectedVersion,data:{}},now,{integration});next=result.state;combined.push(...result.changes);}
  return {state:next,changes:combined,resultingVersion:null};
 }

 if(action==='reorder'){
  if(table!=='DailyFocus'||!Array.isArray(data.ids)||!data.versions||data.ids.length>3||new Set(data.ids).size!==data.ids.length)fail();
  const date=dateOnly(data.date),rows=state.DailyFocus.filter(f=>!f.deleted_at&&f.date===date);
  if(rows.length!==data.ids.length||rows.some(r=>!data.ids.includes(r.id)))fail('CONFLICT',409);
  for(const row of rows){if(data.versions[row.id]!==row.version)fail('CONFLICT',409,{version:row.version});row.sort_order=data.ids.indexOf(row.id);audit(row,'reorder',table);}return {state,changes,resultingVersion:null};
 }
 uuid(id);const rows=state[table],prior=rows.find(row=>row.id===id);
 if(action==='create'){
  if(prior)fail('ENTITY_EXISTS',409);if(expectedVersion!==0)fail('CONFLICT',409);if(rows.length>=limits[table])fail('WORKSPACE_CAPACITY',409);
  if(Object.keys(data).some(key=>!Object.keys(defaults[table]).includes(key)||key==='completed_at'))fail();
  if(table==='Relations'&&!integration&&(data.target_type==='task_cancelled'||data.target_type==='google_task'||data.target_type==='drive_item'||data.target_type==='calendar_event'||data.target_type==='task_schedule'||data.relation_kind==='todo_parent'))fail('EVENT_METADATA_SERVER_ONLY',403);
  if(table==='Documents'&&!integration&&(data.source_type&&data.source_type!=='external_link'||data.drive_file_id||data.mime_type||data.availability&&data.availability!=='link_only'))fail('FILE_METADATA_SERVER_ONLY',403);
  const row={...defaults[table],...data,id,created_at:now,updated_at:now,version:1,deleted_at:null,last_operation_id:command.operationId};
  if(table==='Tasks')row.completed_at=row.status==='done'?now:null;
  if(table==='DailyFocus'){const occupied=rows.filter(r=>!r.deleted_at&&r.date===row.date).map(r=>r.sort_order);row.sort_order=[0,1,2].find(n=>!occupied.includes(n))??3;}
  validateRecord(table,row,state);rows.push(row);change(table,row,'create');if(table==='Tasks')trackCancellation(row,null);return {state,changes,resultingVersion:1};
 }
 if(!prior)fail('NOT_FOUND',404);if(prior.version!==expectedVersion)fail('CONFLICT',409,{version:prior.version});
 if(table==='Relations'&&!integration&&(prior.target_type==='task_cancelled'||prior.target_type==='google_task'||prior.target_type==='drive_item'||prior.target_type==='task_schedule'||prior.relation_kind==='todo_parent'))fail('TODO_METADATA_SERVER_ONLY',403);
 if(action==='update'){
  if(prior.deleted_at)fail('NOT_FOUND',404);if(Object.keys(data).some(key=>!Object.keys(defaults[table]).includes(key)||key==='completed_at'))fail();
  if(table==='Relations'&&!integration&&(['calendar_event','task_schedule','drive_item','google_task','task_cancelled'].includes(data.target_type)||['calendar_event','task_schedule','drive_item','google_task','task_cancelled'].includes(prior.target_type)||data.relation_kind==='todo_parent'||prior.relation_kind==='todo_parent'))fail('EVENT_METADATA_SERVER_ONLY',403);
  if(table==='Documents'&&!integration&&data.url!==undefined&&state.Relations.some(r=>!r.deleted_at&&r.source_type==='document'&&r.source_id===id&&r.target_type==='drive_item'))fail('FILE_METADATA_SERVER_ONLY',403);
  if(table==='Documents'&&!integration&&Object.keys(data).some(key=>!['area_id','project_id','name','tags_json','is_favorite',...(prior.source_type==='external_link'?['url']:[])].includes(key)))fail('FILE_METADATA_SERVER_ONLY',403);
  const row={...prior,...data};if(['Tasks','Notes','DailyLogs','Documents'].includes(table)&&data.project_id!==undefined&&data.project_id!==prior.project_id&&data.area_id===undefined)row.area_id=null;if(table==='Tasks')row.completed_at=row.status==='done'?(prior.status==='done'?prior.completed_at:now):null;
  validateRecord(table,row,state,prior);const previous={...prior};Object.assign(prior,row);audit(prior,'update',table);if(table==='Tasks')trackCancellation(prior,previous);
  if(table==='Tasks'&&!todoChange&&data.due_date!==undefined)for(const rel of state.Relations.filter(r=>!r.deleted_at&&r.source_type==='task'&&r.source_id===id&&r.target_type==='task_schedule')){const value=JSON.parse(rel.target_id);let normalized;try{normalized=normalizeTodoSchedule({date:prior.due_date,time:prior.due_date?value.time:null},value.timeZone);}catch(error){fail(deadlineCode(error));}rel.target_id=JSON.stringify(normalized);audit(rel,'update','Relations');}

 }else if(action==='delete'){
  if(prior.deleted_at)fail('NOT_FOUND',404);
  if(table==='Areas'&&(['Notes','DailyLogs','QuickLinks'].some(tab=>state[tab]?.some(r=>!r.deleted_at&&r.area_id===id))||state.Documents?.some(r=>!r.deleted_at&&r.area_id===id)||state.Projects.some(r=>!r.deleted_at&&r.area_id===id)||state.Tasks.some(r=>!r.deleted_at&&r.area_id===id))||table==='Projects'&&(['Notes','DailyLogs'].some(tab=>state[tab]?.some(r=>!r.deleted_at&&r.project_id===id))||state.Tasks.some(r=>!r.deleted_at&&r.project_id===id)||state.Documents?.some(r=>!r.deleted_at&&r.project_id===id)))fail('ARCHIVE_REQUIRED',409);
  prior.deleted_at=now;audit(prior,'soft_delete',table);
  if(table==='Tasks')for(const tab of ['Subtasks','DailyFocus'])for(const row of state[tab].filter(r=>r.task_id===id&&!r.deleted_at)){row.deleted_at=now;audit(row,'soft_delete',tab);}
 }else if(action==='restore'){
  if(!prior.deleted_at)fail('NOT_DELETED',409);if(Date.parse(now)-Date.parse(prior.deleted_at)>=2592000000)fail('RESTORE_EXPIRED',409);
  const deletedAt=prior.deleted_at,deletionOperation=prior.last_operation_id;prior.deleted_at=null;validateRecord(table,prior,state,prior);audit(prior,'restore',table);
  if(table==='Tasks')for(const row of state.Subtasks.filter(r=>r.task_id===id&&r.deleted_at===deletedAt&&r.last_operation_id===deletionOperation)){row.deleted_at=null;validateRecord('Subtasks',row,state,row);audit(row,'restore','Subtasks');}
 }else fail('ACTION_UNAVAILABLE',400);
 return {state,changes,resultingVersion:prior.version};
}
export function operationMarkers(changes,command,hash,now){return changes.map(({table,row,action})=>({id:randomUUID(),operation_id:command.operationId,entity_type:table,entity_id:row.id??row.key,action,timestamp:now,resulting_version:row.version,payload_hash:hash}));}
export function projectProgress(tasks,projectId){const rows=tasks.filter(t=>!t.deleted_at&&t.project_id===projectId&&t.status!=='cancelled');return {done:rows.filter(t=>t.status==='done').length,total:rows.length};}
