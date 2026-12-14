import { readFileSync,writeFileSync } from 'node:fs';
import { randomUUID,createHash } from 'node:crypto';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
// Parse our fixed schema source, preserving semicolons inside SQL function bodies.
function statements(source){
  const result=[];let part='',quoted=false,dollar=false;
  const text=source.replace(/^--.*$/gm,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(!quoted&&text.slice(i,i+2)==='$$'){dollar=!dollar;part+='$$';i++;continue;}
    if(!dollar&&c==="'"){if(quoted&&text[i+1]==="'"){part+="''";i++;continue;}quoted=!quoted;}
    if(c===';'&&!quoted&&!dollar){if(part.trim())result.push(part.trim());part='';}else part+=c;
  }
  if(part.trim())result.push(part.trim());if(quoted||dollar)throw Error('SQL_SOURCE_UNBALANCED');return result;
}
const store=new NeonControlStore(process.env.CONTROL_DATABASE_URL),workers=[];
try {
  const ddl=statements(readFileSync('src/server/control/neon-schema.sql','utf8'));assert.equal(ddl.length,6);
  await store.sql.transaction(ddl.map(text=>store.sql.query(text)));
  const namespace='spike-'+randomUUID(),hash=createHash('sha256').update('synthetic-metadata-only').digest('hex');
  for(const name of ['A','B'])workers.push(fork(new URL('../spike/neon-worker.mjs',import.meta.url),[name],{stdio:['ignore','ignore','ignore','ipc']}));
  let sequence=0;const trace=[];let total=0;
  const call=(worker,binding,operation)=>new Promise((resolve,reject)=>{
    const id=++sequence;
    const timeout=setTimeout(()=>{worker.off('message',handler);reject(Error('REMOTE_TEST_TIMEOUT'));},30000);
    const handler=r=>{if(r.sequence===id){clearTimeout(timeout);worker.off('message',handler);trace.push(r);resolve(r);}};
    worker.on('message',handler);worker.send({sequence:id,binding,operation,hash});
  });
  for(let i=0;i<100;i++){
    const started=performance.now();
    const pair=await Promise.all(workers.map(worker=>call(worker,namespace+':'+i,randomUUID())));
    assert.deepEqual(pair.map(r=>r.status).sort(),['claimed','frozen']);total+=performance.now()-started;
  }
  for(const worker of workers){const exited=once(worker,'exit');worker.kill('SIGKILL');await exited;}
  assert.equal((await new NeonControlStore(process.env.CONTROL_DATABASE_URL).claim(namespace+':0',randomUUID(),hash)).status,'frozen');
  const binding=namespace+':terminal',operation=randomUUID(),claim=await store.claim(binding,operation,hash);
  assert.equal(claim.status,'claimed');await store.submitted(binding,operation,claim.capability);
  assert.equal((await store.claim(binding,operation,'0'.repeat(64))).status,'mismatch');
  await assert.rejects(store.finishKnownTerminal(binding,operation,'invalid-capability'),/OPERATION_NOT_OWNED/);
  await store.finishKnownTerminal(binding,operation,claim.capability,{httpStatus:200,resultingVersion:2});
  const replay=await store.claim(binding,operation,hash);assert.equal(replay.status,'terminal');assert.equal(replay.result.resultingVersion,2);
  const namespaces=await store.sql`SELECT table_name FROM information_schema.tables WHERE table_schema='pw_control'`;
  const allowed=['lanes','operations','credentials','sessions','oauth_pending','bindings','refresh_intents','external_operations','lifecycle_operations','rate_buckets'];
  assert.ok(namespaces.every(row=>allowed.includes(row.table_name)));
  assert.ok(['lanes','operations'].every(name=>namespaces.some(row=>row.table_name===name)));
  writeFileSync('docs/evidence/02-neon-control-live.json',JSON.stringify({status:'PASS_REAL_REMOTE_CONTROL_SUBSET',provider:'Neon Free',region:'AWS Singapore',races:100,pids:[...new Set(trace.map(t=>t.pid))],pendingSurvivesRequesterKill:true,terminalReplay:true,hashMismatchRejected:true,wrongCapabilityRejected:true,averageRacePairMs:total/100,tables:namespaces.map(r=>r.table_name),googleCalls:0,trace,remaining:'Remote vault/session and downstream Google fault proof still required'},null,2));
  console.log('PASS: Neon real remote 100 two-process races, pending after process kill, terminal replay, hash/capability rejection; metadata-only schema.');
}catch(error){console.log('FAIL: remote control verification. Safe category:',error.code==='42P01'?'SCHEMA_MISSING':'PROVIDER_OR_ASSERTION_FAILURE');process.exitCode=1;}
finally{for(const worker of workers)if(!worker.killed)worker.kill();}
