const localDay=(instant,zone)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(instant));
export function eventOnDay(event,day,zone){
 const start=event.start?.date??(event.start?.dateTime?localDay(event.start.dateTime,zone):null);
 if(!start)return false;
 const end=event.end?.date??(event.end?.dateTime?localDay(new Date(Date.parse(event.end.dateTime)-1),zone):start);
 return start<=day&&(event.end?.date?day<end:day<=end);
}
export function todayWork(snapshot,day,zone){
 const focus=snapshot.DailyFocus.filter(row=>!row.deleted_at&&row.date===day).toSorted((a,b)=>Number(a.sort_order)-Number(b.sort_order)).slice(0,3);
 const agenda=(snapshot.agenda?.enabled?snapshot.agenda.events:[]).toSorted((a,b)=>(a.start.date??a.start.dateTime??'').localeCompare(b.start.date??b.start.dateTime??''));
 const scheduled=new Set(snapshot.Relations.filter(r=>!r.deleted_at&&r.source_type==='task'&&r.target_type==='calendar_event').filter(r=>{try{const target=JSON.parse(r.target_id);return agenda.some(e=>e.id===target.event_id&&eventOnDay(e,day,zone));}catch{return false;}}).map(r=>r.source_id));
 const todoIds=new Set(snapshot.Relations.filter(r=>!r.deleted_at&&r.source_type==='task'&&r.target_type==='task_schedule').map(r=>r.source_id));
 const todos=snapshot.Tasks.filter(t=>!t.deleted_at&&!['done','cancelled'].includes(t.status)&&!focus.some(f=>f.task_id===t.id)&&(todoIds.has(t.id)||t.due_date===day||t.start_date===day||scheduled.has(t.id)||(!t.project_id&&!t.due_date&&!t.start_date))).toSorted((a,b)=>(a.priority==='high'?-1:0)-(b.priority==='high'?-1:0)||String(a.title).localeCompare(String(b.title)));
 return {focus,agenda,todos};
}

export function completedToday(tasks,day,zone){return tasks.filter(task=>!task.deleted_at&&task.status==='done'&&typeof task.completed_at==='string'&&!Number.isNaN(Date.parse(task.completed_at))&&localDay(task.completed_at,zone)===day).length;}
