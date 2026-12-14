// Owner approved ciphertext/session hash/pointer/journal migration to this Neon Free project.
// Never send decrypted Google credentials or productivity content to the control service.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync,chmodSync } from 'node:fs';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import assert from 'node:assert/strict';
const source=new DatabaseSync('.local-control/control.sqlite');
const remote=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
try{
  assert.equal(Number(source.prepare('SELECT count(*) AS n FROM lanes').get().n),0,'Pending local lane: do not migrate');
  assert.equal(Number(source.prepare("SELECT count(*) AS n FROM operations WHERE stage<>'terminal'").get().n),0,'Unknown local operation: do not migrate');
  assert.equal(Number(source.prepare('SELECT count(*) AS n FROM oauth_pending').get().n),0,'OAuth flow pending: do not migrate');
  await remote.sql.query(readFileSync('src/server/control/neon-pointer-schema.sql','utf8'));
  const credentials=source.prepare('SELECT * FROM credentials').all(),sessions=source.prepare('SELECT * FROM sessions').all(),pointers=source.prepare('SELECT * FROM setup_bindings').all();
  assert.equal(credentials.length,2);assert.equal(pointers.length,2);
  for(const row of credentials){
    await remote.sql`INSERT INTO pw_control.credentials(binding,revision,revoked,encrypted) VALUES(${row.binding},${row.revision},${!!row.revoked},${row.encrypted}) ON CONFLICT(binding) DO NOTHING`;
    const imported=await remote.credential(row.binding);assert.equal(imported.revision,row.revision);
    // Validate ciphertext can be decrypted server-side; print neither key nor value.
    assert.ok(imported.value.access_token&&imported.value.refresh_token);
  }
  for(const row of sessions)await remote.sql`INSERT INTO pw_control.sessions(hash,binding,created,seen) VALUES(${row.hash},${row.binding},${row.created},${row.seen}) ON CONFLICT(hash) DO NOTHING`;
  for(const row of pointers)await remote.sql`INSERT INTO pw_control.bindings(binding,operation,workspace,folder,attachments,sheet,stage) VALUES(${row.binding},${row.operation},${row.workspace},${row.folder},${row.attachments},${row.sheet},${row.stage}) ON CONFLICT(binding) DO NOTHING`;
  const operations=source.prepare('SELECT * FROM operations').all();
  let normalizedLegacyTestHashes=0;
  for(const row of operations){
    await remote.sql`INSERT INTO pw_control.lanes(binding) VALUES(${row.binding}) ON CONFLICT DO NOTHING`;
    const result=JSON.parse(row.result??'{"httpStatus":200}');
    const hash=/^[a-f0-9]{64}$/.test(row.hash)?row.hash:createHash('sha256').update(row.hash).digest('hex');
    if(hash!==row.hash)normalizedLegacyTestHashes++;
    await remote.sql`INSERT INTO pw_control.operations(binding,operation,request_hash,capability_hash,stage,http_status,resulting_version,terminal_at)
      VALUES(${row.binding},${row.operation},${hash},${createHash('sha256').update(row.capability).digest('hex')},'terminal',${result.httpStatus},${result.resultingVersion??null},now()) ON CONFLICT DO NOTHING`;
  }
  const verification=await remote.sql`SELECT count(*)::integer AS n FROM pw_control.bindings WHERE stage='ready' AND environment='local'`;assert.equal(verification[0].n,2);
  const envPath='.env.local',env=readFileSync(envPath,'utf8');
  assert.ok(env.includes("CONTROL_PROVIDER='sqlite-development'"));
  writeFileSync(envPath,env.replace("CONTROL_PROVIDER='sqlite-development'","CONTROL_PROVIDER='neon-development'"));chmodSync(envPath,0o600);
  writeFileSync('docs/evidence/02-neon-migration.json',JSON.stringify({status:'PASS_TECHNICAL_CONTROL_MIGRATION',googleAccounts:2,workspacePointers:2,sessionHashes:sessions.length,terminalJournalRecords:operations.length,normalizedLegacyTestHashes,encryptedCredentialsOnly:true,decryptionKeysRemainLocal:true,productivityRowsTransferred:0,oldPointersPreserved:true,provider:'Neon Free Singapore',localCiphertextBackupRetained:true,remaining:'Runtime status/restart and multi-process refresh/fault tests still required'},null,2));
  console.log('PASS: encrypted development credentials, session hashes, unchanged pointers and terminal metadata imported. Server provider selected; no credential values printed.');
}catch{console.log('BLOCKED: migration verification failed; provider selection not changed unless all checks passed. No secret/raw query printed.');process.exitCode=2;}
finally{source.close();}
