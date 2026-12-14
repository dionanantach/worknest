import { PersistentVault } from '../src/server/control/vault.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { LocalControlStore } from '../src/server/control/local-store.mjs';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
const remote=process.env.CONTROL_PROVIDER==='neon-development';
const vault=remote?new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET):new PersistentVault('.local-control/control.sqlite',JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
const control=remote?new NeonControlStore(process.env.CONTROL_DATABASE_URL):new LocalControlStore('.local-control/control.sqlite');
const workers=[];
try{
  const bindings=remote?await vault.sql`SELECT binding,sheet FROM pw_control.bindings WHERE stage='ready' AND environment='local'`:vault.db.prepare("SELECT binding,sheet FROM setup_bindings WHERE stage='ready'").all();
  assert.equal(bindings.length,2,'Two separately provisioned Google test accounts required');
  assert.notEqual(bindings[0].sheet,bindings[1].sheet);
  const counts=[];
  for(const b of bindings){
    const initialization=randomUUID();const claim=await control.claim('workspace:'+b.binding,initialization,'a'.repeat(64));
    if(claim.status!=='claimed')throw Error('WORKSPACE_FROZEN');
    if(remote)await control.submitted('workspace:'+b.binding,initialization,claim.capability);
    const google=new DevelopmentGoogleRepository(vault,b.binding);
    const schema=await google.request('sheets',`spreadsheets/${b.sheet}?fields=sheets(properties(sheetId,title))`);
    if(!schema.sheets.some(s=>s.properties.title==='_Spike'))await google.request('sheets',`spreadsheets/${b.sheet}:batchUpdate`,{method:'POST',body:{requests:[{addSheet:{properties:{sheetId:9000,title:'_Spike'}}}]}});
    // Dedicated synthetic scratch row reset is explicit; never touch user or productivity content.
    await google.request('sheets',`spreadsheets/${b.sheet}:batchUpdate`,{method:'POST',body:{requests:[{updateCells:{start:{sheetId:9000,rowIndex:0,columnIndex:0},rows:[{values:['version','synthetic_value','operation'].map(s=>({userEnteredValue:{stringValue:s}}))},{values:[{userEnteredValue:{numberValue:1}},{userEnteredValue:{numberValue:0}},{userEnteredValue:{stringValue:'initial'}}]}],fields:'userEnteredValue'}}]}});
    counts.push(google.counts);
    await control.finishKnownTerminal('workspace:'+b.binding,initialization,claim.capability);
  }
  for(const name of ['A','B'])workers.push(fork(new URL('../spike/google-live-worker.mjs',import.meta.url),[name],{stdio:['ignore','ignore','ignore','ipc']}));
  let sequence=0;const traces=[];
  const call=(worker,body)=>new Promise(resolve=>{const id=++sequence;const handler=r=>{if(r.sequence===id){worker.off('message',handler);traces.push(r);resolve(r);}};worker.on('message',handler);worker.send({sequence:id,...body});});
  const a=bindings[0],b=bindings[1];
  const race=await Promise.all(workers.map((worker,i)=>call(worker,{binding:a.binding,operation:randomUUID(),expectedVersion:1,value:10+i})));
  assert.deepEqual(race.map(r=>r.httpStatus).sort(),[200,409]);
  const intent={binding:a.binding,operation:randomUUID(),expectedVersion:2,value:20};
  const duplicate=await Promise.all(workers.map(worker=>call(worker,intent)));
  assert.ok(duplicate.every(r=>[200,202].includes(r.httpStatus)));
  const replay=await call(workers[1],intent);assert.equal(replay.httpStatus,200);assert.equal(replay.replayed,true);
  assert.equal((await call(workers[0],{...intent,value:999})).code,'IDEMPOTENCY_MISMATCH');
  assert.equal((await call(workers[0],{...intent,binding:'unbound-synthetic-account'})).httpStatus,404);
  const ga=new DevelopmentGoogleRepository(vault,a.binding),gb=new DevelopmentGoogleRepository(vault,b.binding);
  const finalA=await ga.request('sheets',`spreadsheets/${a.sheet}/values/${encodeURIComponent('_Spike!A2:C2')}`),finalB=await gb.request('sheets',`spreadsheets/${b.sheet}/values/${encodeURIComponent('_Spike!A2:C2')}`);
  assert.equal(Number(finalA.values[0][0]),3);assert.equal(Number(finalA.values[0][1]),20);assert.equal(finalA.values[0][2],intent.operation);
  assert.equal(Number(finalB.values[0][0]),1);assert.equal(Number(finalB.values[0][1]),0);
  writeFileSync('docs/evidence/02-google-live-races.json',JSON.stringify({status:'PASS_LIVE_SUBSET',provider:remote?'Neon Free':'SQLite local',synthetic:true,processes:[...new Set(traces.map(r=>r.pid))],staleVersionStatuses:race.map(r=>r.httpStatus),singleIntentFinalVersion:3,secondAccountUntouched:true,traces,setupCounts:counts,finalReadCounts:[ga.counts,gb.counts],remaining:'Google ambiguous/fault/revoke/retention matrix and actual deployment host still unproven'},null,2));
  console.log('PASS: real Google two-process stale-version conflict, same-intent replay, payload mismatch and separate account scratch-state checks. No IDs/credentials printed.');
}finally{for(const worker of workers)worker.kill();vault.close();control.close?.();}
