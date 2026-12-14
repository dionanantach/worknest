import {createHash} from 'node:crypto';
import {DateTime} from 'luxon';
import {DomainError} from '../workspace/domain.mjs';
import {todoSchedule,todoDeadlineInstant} from '../../config/todo-details.mjs';
export const fingerprint=value=>createHash('sha256').update(value).digest('hex');
export function validSubscription(value){
 if(!value||Array.isArray(value)||Object.keys(value).some(k=>!['endpoint','keys','expirationTime'].includes(k))||!value.keys||Object.keys(value.keys).some(k=>!['auth','p256dh'].includes(k)))throw new DomainError('VALIDATION',400);
 let url;try{url=new URL(value.endpoint);}catch{throw new DomainError('VALIDATION',400);}
 const windows=/^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname);
 const windowsToken=windows&&url.pathname==='/'&&[...url.searchParams.keys()].length===1&&url.searchParams.has('token')&&!!url.searchParams.get('token');
 const allowed=url.hostname==='fcm.googleapis.com'||url.hostname==='updates.push.services.mozilla.com'||/^[a-z0-9-]+\.push\.apple\.com$/.test(url.hostname)||url.hostname==='web.push.apple.com'||url.hostname==='wns2-bl2p.notify.windows.com'||/^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname);
 if(!allowed||url.protocol!=='https:'||url.port||url.username||url.password||url.hash||value.endpoint.length>2048||!/^\/[A-Za-z0-9_./%=:~-]*$/.test(url.pathname)||url.search&&!windowsToken)throw new DomainError('PUSH_ENDPOINT_UNSUPPORTED',400);
 if(!/^[A-Za-z0-9_-]{87}$/.test(value.keys.p256dh??'')||Buffer.from(value.keys.p256dh,'base64url')[0]!==4||!/^[A-Za-z0-9_-]{22}$/.test(value.keys.auth??''))throw new DomainError('VALIDATION',400);
 return {endpoint:url.href,keys:{p256dh:value.keys.p256dh,auth:value.keys.auth}};
}
export function dueReminders(state,now=Date.now()){
 const settings=Object.fromEntries(state.Settings.map(r=>[r.key,JSON.parse(r.value_json)])),zone=settings.timezone??'Asia/Makassar';
 const result=[];
 for(const task of state.Tasks){
  if(task.deleted_at||['done','cancelled'].includes(task.status)||!task.due_date)continue;
  const schedule=todoSchedule(state.Relations,task),timed=todoDeadlineInstant(schedule);
  const instant=timed?Date.parse(timed):DateTime.fromISO(task.due_date+'T09:00',{zone}).toMillis();
  // Bounded catch-up; don't flood users with old tasks after an outage or fresh opt-in.
  if(Number.isFinite(instant)&&instant<=now&&instant>now-15*60000)result.push({key:fingerprint(JSON.stringify(['task',task.id,timed??task.due_date,zone])),at:instant});
 }
 return result.slice(0,100);
}
export const reminderPayload=JSON.stringify({kind:'task-reminder'});
