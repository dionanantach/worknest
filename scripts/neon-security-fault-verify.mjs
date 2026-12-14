import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { currentCredential } from '../src/server/control/credential-service.mjs';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const keys={old:randomBytes(32).toString('hex'),next:randomBytes(32).toString('hex')},secret=randomBytes(32).toString('hex');
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,keys,'old',secret),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
const bindings=[];
async function fixture(){const b=createHash('sha256').update(randomUUID()).digest('hex');bindings.push(b);await v.login(b,{access_token:'SYNTHETIC',refresh_token:'SYNTHETIC_RT',expires_at:0});return b;}
try{
 const binding=await fixture(),session=await v.issueSession(binding);
 let release,entered;const began=new Promise(r=>entered=r),delayed=new Promise(r=>release=r);
 const inFlight=currentCredential(v,control,binding,async()=>{entered();await delayed;return {access_token:'SYNTHETIC_LATE',expires_at:Date.now()+3600000};});
 const rejected=assert.rejects(inFlight,/RECONNECT_REQUIRED/);
 await began;await v.revoke(binding);release();await rejected;
 assert.equal(await v.credential(binding),null);assert.equal(await v.authorize(session),null);
 const invalid=await fixture();let invalidCalls=0;
 await assert.rejects(()=>currentCredential(v,control,invalid,async()=>{invalidCalls++;throw Object.assign(Error('synthetic'),{error:'invalid_grant'});}),/RECONNECT_REQUIRED/);
 assert.equal(invalidCalls,1);assert.equal(await v.credential(invalid),null);
 const rot=await fixture(),rotSession=await v.issueSession(rot);
 const before=(await v.sql`SELECT encrypted FROM pw_control.credentials WHERE binding=${rot}`)[0].encrypted;
 const next=new NeonVault(process.env.CONTROL_DATABASE_URL,keys,'next',secret);assert.equal(await next.rotateCredential(rot),true);
 const restarted=new NeonVault(process.env.CONTROL_DATABASE_URL,{next:keys.next},'next',secret);
 assert.equal((await restarted.credential(rot)).value.refresh_token,'SYNTHETIC_RT');assert.equal(await restarted.authorize(rotSession),rot);
 assert.throws(()=>restarted.open(rot,before),/KEY_UNAVAILABLE/);
 const after=(await v.sql`SELECT encrypted FROM pw_control.credentials WHERE binding=${rot}`)[0].encrypted;
 const tampered=JSON.parse(after);tampered.tag=Buffer.alloc(16).toString('base64');assert.throws(()=>restarted.open(rot,JSON.stringify(tampered)));
 const now=Date.now(),absolute=await v.issueSession(rot,now-604800000);
 await v.sql`UPDATE pw_control.sessions SET seen=${now} WHERE hash=${v.hash(absolute)}`;
 assert.equal(await v.authorize(absolute,now),null);
 const unavailable=new NeonVault(process.env.CONTROL_DATABASE_URL,keys,'old',secret);unavailable.sql=async()=>{throw Error('INJECTED_OUTAGE');};await assert.rejects(()=>unavailable.authorize(rotSession),/INJECTED_OUTAGE/);
 writeFileSync('docs/evidence/02-neon-security-faults.json',JSON.stringify({status:'PASS_REMOTE_SYNTHETIC_SECURITY_FAULTS',refreshPausedThenRevoked:true,lateRefreshCannotResurrect:true,invalidGrantSingleCallRevokes:true,keyRotationAndRestartWithOnlyNewKey:true,tamperedEnvelopeRejected:true,absoluteExpiryDespiteRecentSeen:true,vaultOutageFailsClosed:true,realGoogleGrantRevoked:false},null,2));
 console.log('PASS: real remote vault/service delayed refresh vs revoke, invalid_grant, rotation+restart, tamper, absolute expiry and injected outage. Upstream token responses synthetic.');
}catch{console.log('FAIL: remote security fault verification; no raw credential/error output.');process.exitCode=1;}
finally{for(const binding of bindings){await v.sql`DELETE FROM pw_control.sessions WHERE binding=${binding}`;await v.sql`DELETE FROM pw_control.refresh_intents WHERE binding=${binding}`;await v.sql`DELETE FROM pw_control.credentials WHERE binding=${binding}`;}}
