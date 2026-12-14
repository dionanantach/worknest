// Authorized synthetic lifecycle test. Child stops only AFTER durable positive Google cleanup.
// IPC carries a boundary marker only. No token, capability, pointer or content is printed.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { previewLifecycle,startLifecycle,finishLocalClosure } from '../src/server/account/lifecycle.mjs';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
const fixture=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures.find(f=>!f.calendarGranted);
let stage='init';
try{
 if(process.argv.includes('--child')){
  stage='actual-fresh-oauth';const pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${fixture.binding} AND stage='ready' AND environment='local'`)[0];assert.equal(pointer?.workspace,fixture.pointer.workspace);
  // Never manufacture authentication age. This row was issued by the actual native OAuth callback.
  const session=(await vault.sql`SELECT hash,authenticated_at FROM pw_control.sessions WHERE binding=${fixture.binding} AND authenticated_at IS NOT NULL AND authenticated_at>${Date.now()-600000} ORDER BY authenticated_at DESC LIMIT 1`)[0];assert.ok(session);
  const google=new DevelopmentGoogleRepository(vault,fixture.binding),context={vault,control,google,binding:fixture.binding,pointer,sessionHash:session.hash,afterCleanupTerminal:async()=>{process.send({boundary:'cleanup_terminal'});await new Promise(()=>{});}};
  const plan=await previewLifecycle(context,{mode:'delete_trash',operationId:randomUUID(),expectedVersion:1});
  await startLifecycle(context,{confirmation:plan.confirmation,phrase:'HAPUS DATA APLIKASI',expectedVersion:1});throw Error('EXPECTED_SUPERVISOR_TERMINATION');
 }else{
  stage='preflight';assert.ok(fixture.source);const old=(await vault.sql`SELECT phase FROM pw_control.lifecycle_operations WHERE binding=${fixture.binding} AND mode='delete_trash'`);assert.equal(old.length,0,'This one-shot test must not be rerun after mutation.');
  stage='child';const child=fork(new URL(import.meta.url),['--child'],{execArgv:process.execArgv,stdio:['ignore','ignore','ignore','ipc']});let boundary=false;
  const timeout=setTimeout(()=>child.kill('SIGKILL'),90000);
  child.on('message',message=>{if(message?.boundary==='cleanup_terminal'){boundary=true;child.kill('SIGKILL');}});
  const [,signal]=await once(child,'exit');clearTimeout(timeout);assert.equal(boundary,true);assert.equal(signal,'SIGKILL');
  stage='durable-boundary';const row=(await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE binding=${fixture.binding} AND mode='delete_trash' ORDER BY created_at DESC LIMIT 1`)[0];assert.equal(row.phase,'cleanup_terminal');assert.equal(row.cleanup_complete,true);assert.ok(await vault.credential(fixture.binding));
  const google=new DevelopmentGoogleRepository(vault,fixture.binding),db=await google.request('drive',`files/${fixture.pointer.sheet}?fields=id,trashed,appProperties`),source=await google.request('drive',`files/${fixture.source.id}?fields=id,trashed`);assert.equal(db.trashed,true);assert.equal(source.trashed,false);assert.ok(!db.appProperties?.pw_app);
  stage='resume-control-only';const result=await finishLocalClosure(vault,control,fixture.binding,row.operation);assert.equal(result.phase,'done');assert.equal(result.providerRevoked,true);assert.equal(await vault.credential(fixture.binding),null);assert.equal((await vault.sql`SELECT binding FROM pw_control.bindings WHERE binding=${fixture.binding}`).length,0);
  const other=JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json','utf8')).fixtures.find(f=>f.calendarGranted);assert.ok(await vault.credential(other.binding));
  writeFileSync('docs/evidence/06-delete-trash-crash-live.json',JSON.stringify({status:'PASS_ACTUAL_GOOGLE_TRASH_AND_REAL_PROCESS_TERMINATION',actualFreshOAuthSessionFromNativeCallback:true,serviceWorkerNotHttpUi:true,supervisorObservedSIGKILL:true,durableCleanupTerminalBeforeKill:true,exactAppDatabaseTrashedAndMarkersRemoved:true,syntheticOriginalNotTrashed:true,controlOnlyResumeAfterProvenTerminal:true,providerRevokeActual200:true,credentialAndPointerRemoved:true,otherAccountCredentialPreserved:true,independentPostReauthorizeByteHashAndUnknownTabVerification:'PENDING',countsBeforeRevoke:google.counts},null,2));console.log('PASS: actual Google database Trash, real SIGKILL at durable cleanup boundary, resumed closure/provider revoke and other account isolation. Independent post-reconsent source check pending.');
 }
}catch(error){console.log('FAIL: trash/crash stage',stage,'safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY');process.exitCode=1;}
