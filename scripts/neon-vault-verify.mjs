import { readFileSync,writeFileSync } from 'node:fs';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
const keys={v1:randomBytes(32).toString('hex')},secret=randomBytes(32).toString('hex');
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,keys,'v1',secret);
const binding=createHash('sha256').update('synthetic-vault-'+randomUUID()).digest('hex');
let passed=false;
try{
  const ddl=readFileSync('src/server/control/neon-vault-schema.sql','utf8').split(';').map(s=>s.trim()).filter(Boolean);
  await vault.sql.transaction(ddl.map(s=>vault.sql.query(s)));
  await vault.login(binding,{access_token:'SYNTHETIC_ACCESS',refresh_token:'SYNTHETIC_REFRESH'});
  const session=await vault.issueSession(binding);
  const independent=new NeonVault(process.env.CONTROL_DATABASE_URL,keys,'v1',secret);
  assert.equal(await independent.authorize(session),binding);
  const raw=(await vault.sql`SELECT encrypted FROM pw_control.credentials WHERE binding=${binding}`)[0].encrypted;
  assert.equal(raw.includes('SYNTHETIC_'),false);assert.throws(()=>vault.open('other-binding',raw));
  const pending=await vault.pending({state:'synthetic-state',verifier:'synthetic-verifier'});
  const consumed=await Promise.all([vault.consumePending(pending),independent.consumePending(pending)]);
  assert.equal(consumed.filter(Boolean).length,1);
  const commits=await Promise.all(Array.from({length:20},()=>vault.refreshCommit(binding,1,{access_token:'SYNTHETIC_NEW'})));
  assert.equal(commits.filter(Boolean).length,1);
  assert.equal((await independent.credential(binding)).value.refresh_token,'SYNTHETIC_REFRESH');
  const version=(await vault.credential(binding)).revision;await independent.revoke(binding);
  assert.equal(await vault.refreshCommit(binding,version,{access_token:'SYNTHETIC_LATE'}),false);
  assert.equal(await vault.authorize(session),null);
  await vault.login(binding,{access_token:'SYNTHETIC_ACCESS'});
  const oldSession=await vault.issueSession(binding,1000);
  assert.equal(await independent.authorize(oldSession,86401000),null);
  const expired=await vault.pending({state:'expired'},1000);assert.equal(await vault.consumePending(expired,601000),null);
  passed=true;
  writeFileSync('docs/evidence/02-neon-vault-live.json',JSON.stringify({status:'PASS_REMOTE_SYNTHETIC_VAULT_SUBSET',provider:'Neon Free',encryptedAtApplicationLayer:true,independentClients:true,oauthStateExactlyOneConsumer:true,concurrentVersionCasWinners:1,refreshTokenPreserved:true,revocationRejectedLateRefresh:true,sessionExpiry:true,realGoogleCredentialsUploaded:false,remaining:'Actual remote refresh lane and live account migration not yet verified'},null,2));
  console.log('PASS: remote synthetic vault encryption, sessions, once-only state, 20-way version CAS, absent refresh token preservation, revocation and expiry.');
}catch{console.log('FAIL: remote synthetic vault verification; no raw provider error or secret printed.');process.exitCode=1;}
finally{
  // These exact rows are disposable synthetic test records; no real account is touched.
  if(passed){await vault.sql`DELETE FROM pw_control.sessions WHERE binding=${binding}`;await vault.sql`DELETE FROM pw_control.credentials WHERE binding=${binding}`;}
}
