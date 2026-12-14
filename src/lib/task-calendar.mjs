import {DateTime} from 'luxon';
import {todoSchedule,todoDeadlineInstant} from '../config/todo-details.mjs';
const add=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export function workspaceCalendarWindow(date,view,weekStart='monday'){
 let start=view==='month'?date.slice(0,7)+'-01':date;
 if(view==='month'||view==='week'){const weekday=new Date(start+'T12:00:00Z').getUTCDay();start=add(start,-(weekStart==='sunday'?weekday:(weekday+6)%7));}
 const days=view==='month'?42:view==='week'||view==='agenda'?7:1;
 return {start,end:add(start,days),days};
}
export function taskDeadlineEvents(tasks,from,to,relations=[],timeZone){return tasks.filter(t=>!t.deleted_at&&!['done','cancelled'].includes(t.status)&&typeof t.due_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.due_date)).flatMap(t=>{const schedule=todoSchedule(relations,t),instant=todoDeadlineInstant(schedule),date=instant&&timeZone?DateTime.fromISO(instant).setZone(timeZone).toISODate():t.due_date;if(date<from||date>=to)return [];return [{id:'workspace-task:'+t.id,taskId:t.id,summary:'Tenggat · '+t.title,description:t.description??'',start:instant?{dateTime:instant}:{date:t.due_date},end:instant?{dateTime:new Date(Date.parse(instant)+60000).toISOString()}:{date:add(t.due_date,1)},etag:'task-version-'+t.version,supported:false,recurring:false}];});}
