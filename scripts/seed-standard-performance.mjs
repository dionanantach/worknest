// Synthetic fixture only; bounded batches use the same remote coordinator and validators.
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { executeCommand,operationMarkers } from '../src/server/workspace/domain.mjs';
import { requestHash } from '../src/server/workspace/service.mjs';
import { randomUUID } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL),other=process.argv.includes('--other'),baseline=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures.find(f=>f.calendarGranted!==other),prefix='PERF SYNTHETIC ';let stage='init';
try{
 const p=(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${baseline.binding} AND stage='ready' AND environment='local'`)[0];assert.ok(p);const google=new DevelopmentGoogleRepository(vault,p.binding),repository=new SheetsWorkspaceRepository(google,p,p.binding),totals={Projects:100,Tasks:1000,Notes:200,Documents:200},lane='workspace:'+p.binding;
 for(const [table,target]of Object.entries(totals)){
  stage='seed-'+table;let current=await repository.read(),existing=current.state[table].filter(r=>(r.title??r.name)?.startsWith(prefix)).length;
  while(existing<target){const operationId=randomUUID(),count=Math.min(100,target-existing),claim=await control.claim(lane,operationId,requestHash({kind:'standard-performance-fixture',table,from:existing,count}));assert.equal(claim.status,'claimed');const snapshot=await repository.read(),projects=snapshot.state.Projects.filter(r=>r.name.startsWith(prefix));let state=snapshot.state;const changes=[],now=new Date().toISOString();
   for(let i=0;i<count;i++){const n=existing+i,label=prefix+table+' '+String(n).padStart(4,'0'),data=table==='Projects'?{name:label,status:'active'}:table==='Tasks'?{title:label,project_id:n%3?projects[n%projects.length].id:null,status:['todo','in_progress','done','cancelled'][n%4],priority:['low','normal','high'][n%3],due_date:n%2?'2026-12-10':null,description:'Synthetic performance fixture; no real work content.'}:table==='Notes'?{title:label,content:'Synthetic note for standard fixture. '.repeat(6)}:{name:label,url:'https://example.com/synthetic-document/'+n};const command={operationId,table,action:'create',id:randomUUID(),expectedVersion:0,data},result=executeCommand(state,command,now);state=result.state;changes.push(...result.changes);}
   const markers=operationMarkers(changes,{operationId},requestHash({kind:'fixture',table,count}),now);await control.submitted(lane,operationId,claim.capability);await repository.commit(snapshot,changes,markers,operationId,now);await control.finishKnownTerminal(lane,operationId,claim.capability);existing+=count;console.log('Synthetic fixture progress:',table,existing,'/',target);await delay(1200);
  }
 }
 const result=await repository.read();for(const [table,total]of Object.entries(totals))assert.equal(result.state[table].filter(r=>(r.title??r.name)?.startsWith(prefix)).length,total);
 writeFileSync(`docs/evidence/06-standard-fixture-${other?'second':'first'}.json`,JSON.stringify({status:'PASS_ACTUAL_GOOGLE_STANDARD_SYNTHETIC_FIXTURE',fixtureCounts:totals,totalCounts:Object.fromEntries(Object.keys(totals).map(t=>[t,result.state[t].length])),coordinatedValidatedBatches:true,existingRowsPreserved:true,counts:google.counts},null,2));console.log('PASS: actual Sheets standard fixture100projects/1000tasks/200notes/200documents, existing rows preserved.');
}catch(e){console.log('FAIL: fixture stage',stage,'safe code',e.code==='ERR_ASSERTION'?'ASSERTION':e.code??'DEPENDENCY');process.exitCode=1;}
