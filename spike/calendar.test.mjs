import test from 'node:test';import assert from 'node:assert/strict';
import { localInstant,calendarWindow,validateEventInput,supportedEvent } from '../src/server/calendar/validation.mjs';
import { CalendarRepository } from '../src/server/calendar/repository.mjs';
test('actual Calendar date/DST validators use exclusive all-day end and reject gaps/ambiguous times',()=>{
 assert.throws(()=>localInstant('2026-03-08T02:30','America/New_York'),/NONEXISTENT_LOCAL_TIME/);
 assert.throws(()=>localInstant('2026-11-01T01:30','America/New_York'),/AMBIGUOUS_LOCAL_TIME/);
 assert.match(localInstant('2026-11-01T01:30','America/New_York','earlier'),/-04:00$/);assert.match(localInstant('2026-11-01T01:30','America/New_York','later'),/-05:00$/);
 const allDay=validateEventInput({summary:'Synthetic day',allDay:true,startDate:'2030-01-02',endDate:'2030-01-03'});assert.equal(allDay.end.date,'2030-01-03');assert.equal(allDay.start.date,'2030-01-02');
 assert.throws(()=>calendarWindow('2030-01-01T00:00:00Z','2030-03-01T00:00:00Z','UTC'),/CALENDAR_WINDOW_TOO_LARGE/);
 assert.throws(()=>validateEventInput({summary:'bad',allDay:false,startInstant:'2030-01-02T08:00:00Z',endInstant:'2030-01-02T07:00:00Z',timeZone:'UTC'}),/DATE_ORDER/);
 for(const event of [{recurrence:['RRULE:FREQ=DAILY']},{recurringEventId:'id'},{attendees:[{self:true}]},{locked:true},{eventType:'outOfOffice'},{conferenceData:{}}])assert.equal(supportedEvent(event),false);
 assert.equal(supportedEvent({organizer:{self:true},eventType:'default'}),true);
});
test('actual Calendar repository paginates and sends local app filters without leaking credentials',async()=>{
 const paths=[];const google={async request(service,path){paths.push(path);assert.equal(service,'calendar');return paths.length===1?{items:[{id:'first',start:{date:'2030-01-02'},end:{date:'2030-01-03'}}],nextPageToken:'next'}:{items:[{id:'second',start:{date:'2030-01-03'},end:{date:'2030-01-04'}}]};}};
 const result=await new CalendarRepository(google,'local').list({from:'2030-01-01T00:00:00Z',to:'2030-02-01T00:00:00Z',timeZone:'UTC'});assert.equal(result.events.length,2);assert.equal(paths.length,2);assert.ok(paths.every(p=>p.includes('privateExtendedProperty=pw_app%3Dpersonal-workspace')));assert.ok(paths[1].includes('pageToken=next'));
});
test('42 local days spanning fall DST remain within calendar window',async()=>{
 const {dateWindow}=await import('../src/server/calendar/validation.mjs');const window=dateWindow('2026-11-01','month','America/New_York');assert.equal(window.days,42);assert.equal(Date.parse(window.to)-Date.parse(window.from),42*86400000+3600000);
});
test('authorized personal read omits synthetic filter and keeps ordinary personal events read-only',async()=>{
 const old=process.env.CALENDAR_PERSONAL_READS;process.env.CALENDAR_PERSONAL_READS='true';
 try{let path;const repo=new CalendarRepository({async request(_,p){path=p;return {items:[{id:'personal',summary:'Synthetic personal-read fixture',start:{date:'2030-01-02'},end:{date:'2030-01-03'}}]};}},'local');const r=await repo.list({from:'2030-01-01T00:00:00Z',to:'2030-02-01T00:00:00Z',timeZone:'UTC'});assert.ok(!path.includes('privateExtendedProperty'));assert.equal(r.syntheticOnly,false);assert.equal(r.events[0].supported,false);}finally{if(old===undefined)delete process.env.CALENDAR_PERSONAL_READS;else process.env.CALENDAR_PERSONAL_READS=old;}
});
test('additional calendar must belong to authenticated CalendarList, never arbitrary client ID',async()=>{
 const paths=[];const google={vault:{async credential(){return {value:{scope:'https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.readonly'}};}},binding:'synthetic',async request(_,path){paths.push(path);return path.startsWith('users/me/')?{items:[{id:'shared@example.test',summary:'Shared synthetic calendar',accessRole:'reader'}]}:{items:[]};}};
 const repo=new CalendarRepository(google,'test'),window={from:'2030-01-01T00:00:00Z',to:'2030-02-01T00:00:00Z',timeZone:'UTC'};
 await assert.rejects(repo.list({...window,calendarId:'unauthorized@example.test'}),/EVENT_UNAVAILABLE/);assert.equal(paths.length,1);
 await repo.list({...window,calendarId:'shared@example.test'});assert.ok(paths.at(-1).startsWith('calendars/shared%40example.test/events?'));
});
test('week timetable aligns to the configured week start across year boundaries',async()=>{const {dateWindow}=await import('../src/server/calendar/validation.mjs');assert.equal(dateWindow('2027-01-01','week','Asia/Makassar','monday').dateStart,'2026-12-28');assert.equal(dateWindow('2027-01-01','week','Asia/Makassar','sunday').dateStart,'2026-12-27');});
