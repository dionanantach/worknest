import { DateTime,IANAZone } from 'luxon';
import { DomainError,dateOnly } from '../workspace/domain.mjs';
export function zone(value){if(typeof value!=='string'||value.length>80||!IANAZone.isValidZone(value))throw new DomainError('INVALID_TIMEZONE');return value;}
export function localInstant(value,timeZone,disambiguation){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new DomainError('INVALID_TIME');
 const dt=DateTime.fromISO(value,{zone:zone(timeZone)});if(!dt.isValid||dt.toFormat("yyyy-MM-dd'T'HH:mm")!==value)throw new DomainError('NONEXISTENT_LOCAL_TIME');
 const candidates=dt.getPossibleOffsets().toSorted((a,b)=>a.toMillis()-b.toMillis());
 if(candidates.length>1&&!['earlier','later'].includes(disambiguation))throw new DomainError('AMBIGUOUS_LOCAL_TIME');
 return (disambiguation==='later'?candidates.at(-1):candidates[0]).toISO({suppressMilliseconds:true});
}
export function instant(value){if(typeof value!=='string'||value.length>40||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!DateTime.fromISO(value,{setZone:true}).isValid)throw new DomainError('INVALID_TIME');return value;}
export function calendarWindow(from,to,timeZone){zone(timeZone);instant(from);instant(to);const duration=DateTime.fromISO(to,{setZone:true}).setZone(timeZone).diff(DateTime.fromISO(from,{setZone:true}).setZone(timeZone),'days').days;if(duration<=0||duration>42)throw new DomainError('CALENDAR_WINDOW_TOO_LARGE',400);return {from,to,timeZone};}
export function validateEventInput(data){
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(key=>!['summary','description','allDay','startDate','endDate','startLocal','endLocal','startInstant','endInstant','timeZone','disambiguation'].includes(key)))throw new DomainError('VALIDATION');
 if(typeof data.summary!=='string'||!data.summary.trim()||data.summary.length>200||data.description!=null&&(typeof data.description!=='string'||data.description.length>2000)||typeof data.allDay!=='boolean')throw new DomainError('VALIDATION');
 const result={summary:data.summary.trim(),description:data.description??''};
 if(data.allDay){const start=dateOnly(data.startDate),end=dateOnly(data.endDate);if(!start||!end||end<=start)throw new DomainError('DATE_ORDER');return {...result,start:{date:start},end:{date:end}};}
 const timeZone=zone(data.timeZone),start=data.startLocal?localInstant(data.startLocal,timeZone,data.disambiguation):instant(data.startInstant),end=data.endLocal?localInstant(data.endLocal,timeZone,data.disambiguation):instant(data.endInstant);
 if(Date.parse(end)<=Date.parse(start))throw new DomainError('DATE_ORDER');return {...result,start:{dateTime:start,timeZone},end:{dateTime:end,timeZone}};
}
export function supportedEvent(event){return !!event&&event.status!=='cancelled'&&!event.recurringEventId&&!event.recurrence?.length&&!event.attendees?.length&&!event.locked&&!event.conferenceData&&!event.hangoutLink&&(event.eventType??'default')==='default'&&event.organizer?.self!==false;}
export function eventId(value){if(typeof value!=='string'||!/^[0-9a-v]{5,1024}$/.test(value))throw new DomainError('INVALID_EVENT_ID',400);return value;}
export function etag(value){if(typeof value!=='string'||!/^"[\x21\x23-\x7e]{1,256}"$/.test(value))throw new DomainError('EXPECTED_ETAG_REQUIRED',400);return value;}
export function publicEvent(event){return {id:event.id,summary:event.summary??'Tanpa judul',description:event.description??'',start:event.start,end:event.end,etag:event.etag,htmlLink:event.htmlLink,supported:supportedEvent(event),recurring:!!event.recurringEventId||!!event.recurrence?.length};}
export function dateWindow(startDate,view,timeZone,weekStart='monday'){
 if(!dateOnly(startDate)||!['agenda','day','week','month'].includes(view)||!['monday','sunday'].includes(weekStart))throw new DomainError('VALIDATION',400);
 let start=DateTime.fromISO(startDate,{zone:zone(timeZone)}).startOf('day');const days=view==='month'?42:view==='agenda'||view==='week'?7:1;
 if(view==='month'){start=start.startOf('month');const offset=weekStart==='monday'?start.weekday-1:start.weekday%7;start=start.minus({days:offset});}
 if(view==='week'){const offset=weekStart==='sunday'?start.weekday%7:start.weekday-1;start=start.minus({days:offset});}
 const end=start.plus({days});return {...calendarWindow(start.toISO({suppressMilliseconds:true}),end.toISO({suppressMilliseconds:true}),timeZone),dateStart:start.toISODate(),days};
}
