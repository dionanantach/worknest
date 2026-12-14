import { DomainError } from '../workspace/domain.mjs';
import { calendarWindow,eventId,publicEvent } from './validation.mjs';
const eventFields='id,summary,description,start,end,etag,htmlLink,recurringEventId,recurrence,attendees(self),organizer(self),eventType,locked,conferenceData,hangoutLink,status,extendedProperties';
export class CalendarRepository{
 constructor(google,environment){this.google=google;this.environment=environment;}
 async list({from,to,timeZone,pageSize=100,calendarId='primary'}){
  calendarWindow(from,to,timeZone);if(typeof calendarId!=='string'||calendarId.length>1024||!calendarId)throw new DomainError('VALIDATION',400);if(calendarId!=='primary'){const available=await this.calendars();if(!available.calendars.some(c=>c.id===calendarId))throw new DomainError('EVENT_UNAVAILABLE',404);}if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>2500)throw new DomainError('VALIDATION',400);
  const events=[],seen=new Set();let token;
  do{
   const query=new URLSearchParams({timeMin:from,timeMax:to,timeZone,singleEvents:'true',orderBy:'startTime',maxResults:String(pageSize),fields:`items(${eventFields}),nextPageToken`,...(token?{pageToken:token}:{})});
   // Local tests never read unrelated personal agenda. Preview behavior needs separate authorization.
   if(this.environment==='test'||this.environment==='local'&&process.env.CALENDAR_PERSONAL_READS!=='true'){query.append('privateExtendedProperty','pw_app=personal-workspace');query.append('privateExtendedProperty','pw_env='+this.environment);}
   const page=await this.google.request('calendar','calendars/'+encodeURIComponent(calendarId)+'/events?'+query);events.push(...(page.items??[]));if(events.length>5000)throw new DomainError('CALENDAR_CAPACITY');token=page.nextPageToken;if(token&&seen.has(token))throw new DomainError('PAGINATION_INVALID',503);if(token)seen.add(token);if(seen.size>100)throw new DomainError('CALENDAR_CAPACITY');
  }while(token);
  if(events.some(event=>event.status!=='cancelled'&&(!event.start||!event.end)))throw new DomainError('DEPENDENCY_UNAVAILABLE',503);
  return {events:events.filter(event=>event.status!=='cancelled').map(event=>({...publicEvent(event),supported:calendarId==='primary'&&event.extendedProperties?.private?.pw_app==='personal-workspace'&&event.extendedProperties?.private?.pw_env===this.environment&&publicEvent(event).supported})),fetchedAt:new Date().toISOString(),syntheticOnly:this.environment==='test'||this.environment==='local'&&process.env.CALENDAR_PERSONAL_READS!=='true'};
 }
 async calendars(){
  const credential=await this.google.vault.credential(this.google.binding),scopes=credential?.value.scope?.split(' ')??[];
  if(!scopes.includes('https://www.googleapis.com/auth/calendar.calendarlist.readonly')||!scopes.includes('https://www.googleapis.com/auth/calendar.events.readonly'))return {calendars:[{id:'primary',name:'Kalender utama akun terhubung'}],needsPermission:true};
  const calendars=[],seen=new Set();let token;
  do{const query=new URLSearchParams({maxResults:'100',fields:'items(id,summary,accessRole,backgroundColor),nextPageToken',...(token?{pageToken:token}:{})});const page=await this.google.request('calendar','users/me/calendarList?'+query);for(const c of page.items??[])if(['reader','writer','owner','writerWithoutPrivateAccess'].includes(c.accessRole))calendars.push({id:c.id,name:c.summary??'Kalender',color:c.backgroundColor});token=page.nextPageToken;if(token&&seen.has(token))throw new DomainError('PAGINATION_INVALID',503);if(token)seen.add(token);if(seen.size>100)throw new DomainError('CALENDAR_CAPACITY');}while(token);
  return {calendars:[{id:'primary',name:'Kalender utama akun terhubung'},...calendars],needsPermission:false};
 }
 get(id){return this.google.request('calendar',`calendars/primary/events/${eventId(id)}?fields=${eventFields}`);}
 insert(id,data,operation){return this.google.request('calendar',`calendars/primary/events?sendUpdates=none&fields=${eventFields}`,{method:'POST',body:{...data,id,extendedProperties:{private:{pw_app:'personal-workspace',pw_env:this.environment,pw_operation:operation}}}});}
 update(id,data,version){return this.google.request('calendar',`calendars/primary/events/${eventId(id)}?sendUpdates=none&fields=${eventFields}`,{method:'PATCH',body:data,ifMatch:version});}
 delete(id,version){return this.google.request('calendar',`calendars/primary/events/${eventId(id)}?sendUpdates=none`,{method:'DELETE',ifMatch:version});}
}
