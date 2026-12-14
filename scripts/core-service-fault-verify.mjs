import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { mutateWorkspace } from '../src/server/workspace/service.mjs';
import { GoogleDependencyError } from '../src/server/google/development-repository.mjs';
import { randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL),fixtures=[];
async function fixture(){const binding=createHash('sha256').update(randomUUID()).digest('hex'),pointer={workspace:randomUUID(),manual_paused:false};fixtures.push(binding);await v.login(binding,{access_token:'SYNTHETIC_ONLY'});await v.sql`INSERT INTO pw_control.bindings(binding,operation,workspace,stage,environment) VALUES(${binding},${randomUUID()},${pointer.workspace},'ready','local')`;return {vault:v,control,pointer,binding};}
const command=()=>({operationId:randomUUID(),table:'Tasks',action:'create',id:randomUUID(),expectedVersion:0,data:{title:'SYNTHETIC_CORE_CONTENT_SENTINEL'}});
const state=()=>({Settings:[],Areas:[],Projects:[],Tasks:[],Subtasks:[],DailyFocus:[],Documents:[],Relations:[],Notes:[],DailyLogs:[],QuickLinks:[],Reflections:[]});
try{
 const cases=[];
 for(const mode of ['read-failed','known-403','commit-response-lost']){
  const f=await fixture(),cmd=command();let effects=0,commits=0;
  const repository={async read(){if(mode==='read-failed')throw Error('SYNTHETIC_READ_OUTAGE');return {state:state()};},async commit(){commits++;if(mode==='known-403')throw new GoogleDependencyError(403,'POST');effects++;throw Error('SYNTHETIC_RESPONSE_LOST');}};
  if(mode==='commit-response-lost'){
   const first=await mutateWorkspace({...f,repository,command:cmd});assert.equal(first.status,202);
   assert.equal((await mutateWorkspace({...f,repository,command:cmd})).status,202);assert.equal(commits,1);assert.equal(effects,1);
   await assert.rejects(()=>mutateWorkspace({...f,repository,command:command()}),e=>e.code==='WORKSPACE_BUSY'&&e.status===423);assert.equal(commits,1);
  }else await assert.rejects(()=>mutateWorkspace({...f,repository,command:cmd}),e=>e.status===(mode==='known-403'?403:503));
  const rows=await v.sql`SELECT * FROM pw_control.operations WHERE binding=${'workspace:'+f.binding}`;
  assert.equal(JSON.stringify(rows).includes(cmd.data.title),false);assert.equal(rows[0].stage,mode==='commit-response-lost'?'submitted':'terminal');
  if(mode==='read-failed')assert.equal(commits,0);if(mode==='known-403')assert.equal(effects,0);
  cases.push({mode,effects,commitInvocations:commits,stage:rows[0].stage,commandContentInJournal:false});
 }
 writeFileSync('docs/evidence/03-core-service-faults.json',JSON.stringify({status:'PASS_REAL_REMOTE_CORE_SERVICE_FAULTS',actualServiceAndControl:true,googleTransport:'synthetic read/write fault injection, not actual Google outage',cases,ambiguousRetryEffects:1,successorNeverBypasses:true,unknownIntentHasNoFalseSuccess:true,notAdmittedIntentDefinite423:true},null,2));
 console.log('PASS: actual core service+remote Neon read outage/known rejection/ambiguous commit, same intent no second effect, successor blocked and no command payload in journal. Google faults synthetic.');
}catch(error){console.log('FAIL: core service faults, safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('core-service-fault-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{for(const binding of fixtures){await v.sql`DELETE FROM pw_control.bindings WHERE binding=${binding}`;await v.sql`DELETE FROM pw_control.credentials WHERE binding=${binding}`;}}
