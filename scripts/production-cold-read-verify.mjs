import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),sessions=[],results=[];let child,stage='init';
try{
 const fixtures=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures;
 for(const [account,f]of fixtures.entries()){
  const session=await vault.issueSession(f.binding);sessions.push(session);
  for(let n=0;n<3;n++){
   stage='fresh-next-process';const start=performance.now();child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3002'],{env:{...process.env,APP_ORIGIN:'http://127.0.0.1:3002'},stdio:['ignore','pipe','ignore']});let ready=false;await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('START_TIMEOUT')),20000);child.stdout.on('data',buffer=>{if(buffer.toString().includes('Ready in')){ready=true;clearTimeout(timer);resolve();}});child.once('exit',()=>{if(!ready){clearTimeout(timer);reject(Error('START_FAILED'));}});});const readyMs=performance.now()-start;
   stage='first-api-read';const begin=performance.now(),response=await fetch('http://127.0.0.1:3002/api/workspace/data?overview=1',{headers:{Cookie:'__Host-pw_session='+session},signal:AbortSignal.timeout(45000)}),bytes=await response.arrayBuffer(),ms=performance.now()-begin;assert.equal(response.status,200);const dto=JSON.parse(Buffer.from(bytes).toString());assert.ok(dto.snapshot.Tasks.length>=1000);results.push({accountOrdinal:account+1,run:n+1,processReadyMs:readyMs,firstApiReadMs:ms,googleReads:Number(response.headers.get('x-pw-google-reads')),googleWrites:Number(response.headers.get('x-pw-google-writes')),responseBytes:bytes.byteLength});
   child.kill('SIGTERM');await once(child,'exit');child=null;
  }
 }
 writeFileSync('docs/evidence/06-production-cold-read.json',JSON.stringify({status:'PASS_MEASURED_LOCAL_PRODUCTION_COLD_PROCESS_READS',actualAccounts:2,freshNodeProcesses:6,results,hostOrNeonComputeColdStartNotClaimed:true,warmSamplesSeparately:'06-performance-actual.json',noVercelDeployment:true},null,2));console.log('PASS: six fresh local production Next processes, separate first-request latency and two actual1000-task Google workspaces measured.');
}catch(e){console.log('FAIL: cold-read stage',stage,'safe code',e.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY');process.exitCode=1;}finally{child?.kill('SIGTERM');for(const session of sessions)await vault.logout(session);}
