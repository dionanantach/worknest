export type ProductivityRow={id:string;deleted_at?:string|null;[key:string]:unknown};
export function dateInZone(instant:Date|string,timeZone:string){return new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(instant));}
export function greeting(instant:Date|string,timeZone:string,name?:string){
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',hourCycle:'h23'}).format(new Date(instant)));
 const period=hour>=5&&hour<11?'pagi':hour>=11&&hour<15?'siang':hour>=15&&hour<18?'sore':'malam';
 const safeName=name?.trim().slice(0,80);return `Selamat ${period}${safeName?', '+safeName:''}`;
}
export function addDays(date:string,days:number){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function weekRange(date:string,weekStart:string){const weekday=new Date(date+'T00:00:00Z').getUTCDay(),offset=weekStart==='sunday'?weekday:(weekday+6)%7,start=addDays(date,-offset);return {start,next:addDays(start,7),last:addDays(start,6)};}
export function weeklyRecap(data:Record<string,ProductivityRow[]>,date:string,timeZone:string,weekStart:string){
 const range=weekRange(date,weekStart),within=(day:string)=>day>=range.start&&day<range.next;
 const tasks=data.Tasks.filter(t=>!t.deleted_at),completed=tasks.filter(t=>t.status==='done'&&typeof t.completed_at==='string'&&within(dateInZone(t.completed_at,timeZone)));
 const logs=data.DailyLogs.filter(r=>!r.deleted_at&&within(String(r.date))),reflections=data.Reflections.filter(r=>!r.deleted_at&&within(String(r.date))),focus=data.DailyFocus.filter(r=>!r.deleted_at&&within(String(r.date)));
 return {...range,completed,logs,reflections,focusTotal:focus.length,focusDone:focus.filter(f=>tasks.find(t=>t.id===f.task_id)?.status==='done').length};
}

export function reviewDashboard(data:Record<string,ProductivityRow[]>,date:string,timeZone:string,weekStart:string){
 const recap=weeklyRecap(data,date,timeZone,weekStart),active=(table:string)=>(data[table]??[]).filter(row=>!row.deleted_at),within=(day:string)=>day>=recap.start&&day<recap.next;
 const tasks=active('Tasks'),openTasks=tasks.filter(row=>!['done','cancelled'].includes(String(row.status))),projects=active('Projects').filter(row=>!['completed','archived'].includes(String(row.status)));
 const attention=openTasks.filter(row=>typeof row.due_date==='string'&&row.due_date<=recap.last).toSorted((a,b)=>String(a.due_date).localeCompare(String(b.due_date)));
 const projectProgress=projects.map(project=>{const linked=tasks.filter(row=>row.project_id===project.id&&row.status!=='cancelled'),done=linked.filter(row=>row.status==='done').length;return {project,total:linked.length,done,percent:linked.length?Math.round(done/linked.length*100):0};});
 const activity:{id:string;title:string;day:string;kind:'task'|'log'|'note'|'document'|'link'|'reflection';target:'Tasks'|'DailyLogs'|'Notes'|'documents'|'QuickLinks'|'Review'}[]=[];
 for(const row of recap.completed)activity.push({id:'task:'+row.id,title:String(row.title),day:dateInZone(String(row.completed_at),timeZone),kind:'task',target:'Tasks'});
 for(const row of recap.logs)activity.push({id:'log:'+row.id,title:String(row.title),day:String(row.date),kind:'log',target:'DailyLogs'});
 for(const row of recap.reflections)activity.push({id:'reflection:'+row.id,title:'Refleksi harian',day:String(row.date),kind:'reflection',target:'Review'});
 for(const [table,kind,target] of [['Notes','note','Notes'],['Documents','document','documents'],['QuickLinks','link','QuickLinks']] as const)for(const row of active(table)){const timestamp=row.updated_at;if(typeof timestamp!=='string'||!Number.isFinite(Date.parse(timestamp)))continue;const day=dateInZone(timestamp,timeZone);if(within(day))activity.push({id:kind+':'+row.id,title:String(row.title??row.name??''),day,kind,target});}
 const days=Array.from({length:7},(_,i)=>{const day=addDays(recap.start,i);return {day,completed:recap.completed.filter(row=>dateInZone(String(row.completed_at),timeZone)===day).length,logs:recap.logs.filter(row=>row.date===day).length};});
 return {...recap,openTasks,attention,projectProgress,days,activity:activity.toSorted((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id)),counts:{projects:projects.length,areas:active('Areas').filter(row=>row.status!=='archived').length,notes:active('Notes').length,documents:active('Documents').length,links:active('QuickLinks').length},focusPercent:recap.focusTotal?Math.round(recap.focusDone/recap.focusTotal*100):0};
}
