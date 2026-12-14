import { DateTime } from 'luxon';
import { CalendarRepository } from './repository.mjs';
import { calendarGrant } from './service.mjs';
import { dateWindow } from './validation.mjs';
export async function overviewAgenda(context,snapshot){
 const settings=Object.fromEntries(snapshot.state.Settings.map(r=>[r.key,JSON.parse(r.value_json)]));
 if(!settings.calendar_enabled)return {enabled:false,events:[]};
 if(!await calendarGrant(context.vault,context.binding))return {enabled:false,errorCode:'CALENDAR_NOT_CONNECTED',events:[]};
 try{const window=dateWindow(DateTime.now().setZone(settings.timezone).toISODate(),'agenda',settings.timezone,settings.week_start),agenda=await new CalendarRepository(context.google,context.pointer.environment).list(window);return {...agenda,enabled:true};}
 catch{return {enabled:false,errorCode:'CALENDAR_UNAVAILABLE',events:[]};} // Optional source never removes core snapshot.
}
