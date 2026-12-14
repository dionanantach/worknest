import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { CalendarRepository } from '../src/server/calendar/repository.mjs';
import { calendarGrant } from '../src/server/calendar/service.mjs';
import { createHash } from 'node:crypto';
import { existsSync,readFileSync,writeFileSync,chmodSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),hash=value=>createHash('sha256').update(value).digest('hex');
try{
 const pointers=await v.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local'`,fixtures=[];assert.equal(pointers.length,2);
 for(const p of pointers){const google=new DevelopmentGoogleRepository(v,p.binding),snapshot=await new SheetsWorkspaceRepository(google,p,p.binding).read(),docs=snapshot.state.Documents.filter(d=>d.source_type==='app_upload'&&d.mime_type==='text/plain'&&d.drive_file_id);let source;
  for(const d of docs)try{const file=await google.request('drive',`files/${d.drive_file_id}?fields=id,trashed,parents,appProperties`);if(file.trashed||file.appProperties?.pw_app!=='personal-workspace'||file.appProperties?.pw_role!=='upload'||file.appProperties?.pw_workspace!==p.workspace)continue;const bytes=await google.request('drive',`files/${file.id}?alt=media`,{responseType:'bytes'});source={id:file.id,hash:hash(bytes),byteCount:bytes.length};break;}catch{}
  let spikeHash=null;const metadata=await google.request('sheets',`spreadsheets/${p.sheet}?fields=sheets(properties(title))`);if(metadata.sheets.some(s=>s.properties.title==='_Spike')){const values=await google.request('sheets',`spreadsheets/${p.sheet}/values/_Spike!A1:Z100`);spikeHash=hash(JSON.stringify(values.values??[]));}
  let event=null;if(await calendarGrant(v,p.binding)&&existsSync('.local-control/calendar-visual-fixture.json')){const saved=JSON.parse(readFileSync('.local-control/calendar-visual-fixture.json','utf8')),e=await new CalendarRepository(google,'local').get(saved.eventId);event={id:e.id,htmlLink:e.htmlLink,hash:hash(JSON.stringify([e.summary,e.description??'',e.start,e.end]))};}
  fixtures.push({binding:p.binding,pointer:p,source,spikeHash,event,calendarGranted:await calendarGrant(v,p.binding)});
 }
 assert.ok(fixtures.some(f=>f.source));assert.ok(fixtures.some(f=>f.event));writeFileSync('.local-control/06-lifecycle-fixtures.json',JSON.stringify({synthetic:true,fixtures},null,2),{mode:0o600});chmodSync('.local-control/06-lifecycle-fixtures.json',0o600);
 writeFileSync('docs/evidence/06-lifecycle-fixtures-prepared.json',JSON.stringify({status:'PASS_SYNTHETIC_BASELINES_PREPARED',actualGoogleAccounts:fixtures.length,driveSourcesHashed:fixtures.filter(f=>f.source).length,syntheticSpikeTabsHashed:fixtures.filter(f=>f.spikeHash).length,calendarEventsHashed:fixtures.filter(f=>f.event).length,privatePointersNotInEvidence:true,destructiveOperations:0},null,2));console.log('PASS: private baseline pointers and hashes for actual synthetic Drive sources, spike tabs and Calendar event; no destructive action.');
}catch(e){console.log('FAIL: lifecycle fixture preparation safe code',e.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY');process.exitCode=1;}
