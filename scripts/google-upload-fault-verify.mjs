import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { completeUploadLink } from '../src/server/documents/service.mjs';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);let worker;
try{
 const pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0],binding=pointer.binding,operationId=randomUUID(),documentId=randomUUID(),messages=[];
 worker=fork(new URL('../spike/upload-lost-response-worker.mjs',import.meta.url),[],{stdio:['ignore','ignore','ignore','ipc']});
 const complete=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('WORKER_TIMEOUT')),45000);worker.on('message',message=>{messages.push(message);if(message.stage==='returned'||message.stage==='failed'){clearTimeout(timer);resolve(message);}});});worker.send({binding,operationId,documentId});
 const result=await complete;assert.equal(result.stage,'returned');assert.equal(result.status,202);assert.equal(result.counts.writes,1);assert.ok(messages.some(m=>m.stage==='google_applied'));
 const exited=once(worker,'exit');worker.kill('SIGKILL');await exited;
 const google=new DevelopmentGoogleRepository(vault,binding),repository=new SheetsWorkspaceRepository(google,pointer,binding),j=(await vault.sql`SELECT * FROM pw_control.external_operations WHERE binding=${binding} AND operation=${operationId}`)[0];assert.equal(j.stage,'uploading');
 assert.equal((await control.claim('workspace:'+binding,randomUUID(),'a'.repeat(64))).status,'frozen');
 const file=await google.request('drive',`files/${j.external_id}?fields=id,appProperties,trashed`);assert.equal(file.trashed,false);assert.equal(file.appProperties.pw_operation,operationId);assert.equal(file.appProperties.pw_workspace,pointer.workspace);
 const before=await repository.read();assert.equal(before.state.Documents.some(d=>d.id===documentId),false);
 // Test supervisor has actual observed process death and positive Drive marker; no absent-marker inference.
 await vault.sql`UPDATE pw_control.external_operations SET stage='link_pending',updated_at=now() WHERE binding=${binding} AND operation=${operationId}`;
 await control.finishKnownTerminal('workspace:'+binding,operationId,messages.find(m=>m.stage==='claimed').capability,{httpStatus:503});
 const writtenBefore=google.counts.writes,recovery=await completeUploadLink({vault,control,google,repository,pointer,binding},{uploadOperationId:operationId,operationId:randomUUID()});assert.equal(recovery.status,200);assert.equal(google.counts.writes-writtenBefore,1);
 assert.equal((await google.discover(operationId)).length,1);const after=await repository.read();assert.equal(after.state.Documents.filter(d=>d.id===documentId&&!d.deleted_at).length,1);
 writeFileSync('docs/evidence/04-upload-lost-response-live.json',JSON.stringify({status:'PASS_REAL_DRIVE_LOST_RESPONSE_SIGKILL',workerPid:worker.pid,actualDriveFileCreated:1,syntheticResponseLossAfterActualCommit:true,unknown202:true,workspaceFrozenUntilProof:true,actualSigkillObserved:true,positiveDriveMarkerVerified:true,metadataAbsentBeforeRecovery:true,linkOnlyRecoverySheetWrites:1,secondUploadWrites:0,finalFiles:1,finalDocumentRows:1,counts:google.counts,limits:'Supervisor test-only with original capability; production unknown operations remain frozen until safe terminal proof, no automatic takeover endpoint.'},null,2));console.log('PASS: actual Drive commit/response-loss+SIGKILL freezes workspace; positive-marker proof then link-only recovery produces one file and one Document row.');
}catch(error){console.log('FAIL: upload fault safe code',error.code==='ERR_ASSERTION'?'ASSERTION':'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('google-upload-fault-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{if(worker&&!worker.killed)worker.kill();}
