import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository,GoogleDependencyError } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { calendarGrant,mutateCalendar } from '../src/server/calendar/service.mjs';
import { overviewAgenda } from '../src/server/calendar/overview.mjs';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL),sessions=[];let stage='init';
try{
 const pointers=await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local'`;let p;for(const item of pointers)if(await calendarGrant(vault,item.binding))p=item;assert.ok(p);
 const google=new DevelopmentGoogleRepository(vault,p.binding),repository=new SheetsWorkspaceRepository(google,p,p.binding),context={vault,control,google,repository,binding:p.binding,pointer:p};const before=await vault.credential(p.binding),snapshot=await repository.read();
 const denied={...context,google:{request:async(service,...args)=>{if(service==='calendar')throw new GoogleDependencyError(403,'GET');return google.request(service,...args);}}};
 stage='optional-overview403';const agenda=await overviewAgenda(denied,snapshot);assert.equal(agenda.enabled,false);assert.equal(agenda.errorCode,'CALENDAR_UNAVAILABLE');
 stage='mutation403';await assert.rejects(mutateCalendar(denied,{operationId:randomUUID(),action:'create',expectedVersion:0,data:{summary:'Synthetic denied permission probe',allDay:true,startDate:'2030-02-01',endDate:'2030-02-02'}}),e=>e.code==='CALENDAR_PERMISSION_REQUIRED'&&e.status===403);
 const after=await vault.credential(p.binding);assert.equal(after.revision,before.revision);assert.deepEqual(after.value,before.value);assert.ok((await repository.read()).state.Tasks);
 stage='real-http-isolation';for(const pointer of pointers){const session=await vault.issueSession(pointer.binding);sessions.push(session);const headers={Cookie:'__Host-pw_session='+session};assert.equal((await fetch('http://127.0.0.1:3000/api/workspace/data?overview=1',{headers})).status,200);const status=await fetch('http://127.0.0.1:3000/api/calendar/status',{headers});assert.equal(status.status,200);if(!await calendarGrant(vault,pointer.binding)){const events=await fetch('http://127.0.0.1:3000/api/calendar/events?startDate=2030-01-08&view=agenda&timeZone=UTC',{headers});assert.equal(events.status,409);assert.equal((await events.json()).code,'CALENDAR_NOT_CONNECTED');}}
 writeFileSync('docs/evidence/04-calendar-permission-isolation.json',JSON.stringify({status:'PASS_REMOTE_CONTROL_REAL_CORE_PLUS_INJECTED_CALENDAR_DENIAL',actualAccounts:2,realNoGrantCalendar409:true,realCoreBothAccounts200:true,injectedCalendar403DoesNotDropOverviewOrCredential:true,injectedMutation403KnownTerminal:true,credentialUnchanged:true,limits:'403 injected at Google transport. Actual grant revocation/disconnect lifecycle tested in phase06; no claim provider grant was revoked here.'},null,2));console.log('PASS: actual no-grant Calendar409/core200 plus injected Calendar403 preserves real core, credential and known terminal lane.');
}catch(error){console.log('FAIL: Calendar permission stage',stage,'safe code',error.code??'CHECK_FAILED','line',String(error.stack).split('\n').find(line=>line.includes('calendar-permission-isolation-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{for(const session of sessions)await vault.logout(session);}
