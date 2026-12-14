import test from 'node:test';
import assert from 'node:assert/strict';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
const vault={credential:async()=>({value:{access_token:'SYNTHETIC_TOKEN',scope:'https://www.googleapis.com/auth/drive.file',expires_at:Date.now()+3600000}})};
test('Google error reasons use an allowlist; raw body is never exposed',async t=>{
 for(const [status,reason,expected]of [[401,'private-secret','RECONNECT_REQUIRED'],[403,'storageQuotaExceeded','DRIVE_STORAGE_FULL'],[403,'userRateLimitExceeded','RATE_LIMITED'],[403,'accessNotConfigured','API_DISABLED'],[403,'domainPolicy','GOOGLE_ADMIN_BLOCKED'],[403,'private-secret','PERMISSION_REQUIRED'],[404,'private-secret','FILE_UNAVAILABLE'],[412,'private-secret','DEPENDENCY_UNAVAILABLE'],[429,'private-secret','RATE_LIMITED'],[503,'private-secret','DEPENDENCY_UNAVAILABLE']]){
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({error:{message:'RAW_PRIVATE_BODY',errors:[{reason}]}}),{status}));
  await assert.rejects(new DevelopmentGoogleRepository(vault,'test').request('sheets','spreadsheets/synthetic',{method:'POST',body:{synthetic:true}}),e=>e.appCode===expected&&!e.message.includes('RAW_PRIVATE_BODY')&&!JSON.stringify(e).includes('private-secret'));
  t.mock.restoreAll();
 }
});
test('safe GET retries bounded twice; mutations and unknown network outcomes never generic retry',async t=>{
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return new Response('{}',{status:503});});
 const read=new DevelopmentGoogleRepository(vault,'test');await assert.rejects(read.request('sheets','spreadsheets/synthetic'),e=>e.httpStatus===503);assert.equal(calls,3);assert.equal(read.counts.reads,3);
 calls=0;await assert.rejects(new DevelopmentGoogleRepository(vault,'test').request('sheets','spreadsheets/synthetic:batchUpdate',{method:'POST',body:{requests:[]}}),e=>e.outcomeKnown===false);assert.equal(calls,1);
 t.mock.restoreAll();calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;throw Error('SYNTHETIC_NETWORK_FAILURE');});await assert.rejects(new DevelopmentGoogleRepository(vault,'test').request('sheets','spreadsheets/synthetic:batchUpdate',{method:'POST'}));assert.equal(calls,1);
});
test('provider adapter rejects arbitrary URLs and denied Calendar before any fetch',async t=>{
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;throw Error('MUST_NOT_FETCH');});const g=new DevelopmentGoogleRepository(vault,'test');
 for(const path of ['https://example.com/','//example.com','../secret'])await assert.rejects(g.request('drive',path),/INVALID_GOOGLE_PATH/);
 await assert.rejects(g.request('calendar','calendars/primary/events'),/CALENDAR_NOT_CONNECTED/);assert.equal(calls,0);
});
