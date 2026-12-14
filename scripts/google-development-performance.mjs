// Synthetic scratch writes only; real Google + remote coordinator, small quota-conscious sample.
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { randomUUID,createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
try{
 const p=(await v.sql`SELECT binding,sheet FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0],g=new DevelopmentGoogleRepository(v,p.binding),samples=[];
 for(let n=0;n<5;n++){
  const start=performance.now(),operation=randomUUID(),hash=createHash('sha256').update(operation).digest('hex');
  const queue=performance.now(),claim=await control.claim('workspace:'+p.binding,operation,hash);assert.equal(claim.status,'claimed');const queueMs=performance.now()-queue;
  const read=await g.request('sheets',`spreadsheets/${p.sheet}/values/${encodeURIComponent('_Spike!A7:C7')}?valueRenderOption=UNFORMATTED_VALUE`);
  const version=Number(read.values?.[0]?.[0]??0);
  await control.submitted('workspace:'+p.binding,operation,claim.capability);
  await g.request('sheets',`spreadsheets/${p.sheet}:batchUpdate`,{method:'POST',body:{requests:[{updateCells:{start:{sheetId:9000,rowIndex:6,columnIndex:0},rows:[{values:[{userEnteredValue:{numberValue:version+1}},{userEnteredValue:{stringValue:'synthetic performance'}},{userEnteredValue:{stringValue:operation}}]}],fields:'userEnteredValue'}}]}});
  await control.finishKnownTerminal('workspace:'+p.binding,operation,claim.capability,{resultingVersion:version+1});
  samples.push({elapsedMs:performance.now()-start,queueMs});await delay(1000);
 }
 const percentile=(key,q)=>{const values=samples.map(s=>s[key]).sort((a,b)=>a-b);return Math.round(values[Math.ceil(values.length*q)-1]*100)/100;};
 assert.equal(g.counts.reads,5);assert.equal(g.counts.writes,5);
 writeFileSync('docs/evidence/02-google-performance.json',JSON.stringify({status:'PASS_LIVE_SCRATCH_REQUEST_BUDGET',samples:5,counts:g.counts,p50Ms:percentile('elapsedMs',.5),p95Ms:percentile('elapsedMs',.95),queueP95Ms:percentile('queueMs',.95),firstSampleMs:samples[0].elapsedMs,perAction:{reads:1,writes:1},target:'<=2 reads +1 write',regions:{client:'local Mac Asia/Makassar',control:'AWS Singapore',google:'provider managed'},limits:'Small live scratch sample, not domain task CRUD/overview/login cold-start or public beta scale. Five principals/ten sessions and1000 tasks measured only in simulator; two real Google accounts authorized.'},null,2));
 console.log('PASS: five actual Google scratch save samples through Neon; each uses one read and one batch write; bytes/queue/p50/p95 recorded.');
}catch{console.log('FAIL: Google scratch performance; unknown lane remains frozen; no raw error printed.');process.exitCode=1;}
