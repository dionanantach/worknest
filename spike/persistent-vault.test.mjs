import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { PersistentVault } from '../src/server/control/vault.mjs';
test('persistent vault: encrypted restart, once-only OAuth state, revocation CAS and session expiry', () => {
  const dir=mkdtempSync(join(tmpdir(),'pw-vault-')), path=join(dir,'control.sqlite');
  const keys={v1:randomBytes(32).toString('hex')}, secret=randomBytes(32).toString('hex');
  let vault=new PersistentVault(path,keys,'v1',secret);
  try {
    const tokens={access_token:'SYNTHETIC_PRIVATE_ACCESS',refresh_token:'SYNTHETIC_PRIVATE_REFRESH'};
    vault.login('account-a',tokens);
    const session=vault.issueSession('account-a',1000), pending=vault.pending({state:'synthetic-state',verifier:'synthetic-verifier'},1000);
    assert.equal(vault.authorize(session,1001),'account-a');
    assert.equal(vault.authorize(session,86401001),null);
    const session2=vault.issueSession('account-a');
    vault.close(); vault=new PersistentVault(path,keys,'v1',secret);
    assert.equal(vault.authorize(session2),'account-a');
    assert.equal(vault.consumePending(pending,1001).state,'synthetic-state');
    assert.equal(vault.consumePending(pending,1001),null);
    assert.equal(vault.refreshCommit('account-a',1,{access_token:'SYNTHETIC_NEW'}),true);
    assert.equal(vault.credential('account-a').value.refresh_token,tokens.refresh_token);
    assert.throws(()=>vault.open('account-b',vault.db.prepare('SELECT encrypted FROM credentials WHERE binding=?').get('account-a').encrypted));
    vault.revoke('account-a');
    assert.equal(vault.refreshCommit('account-a',2,tokens),false);
    assert.equal(vault.authorize(session2),null);
    const expired=vault.pending({state:'old'},1000); assert.equal(vault.consumePending(expired,601000),null);
    for(const file of readdirSync(dir)) assert.equal(readFileSync(join(dir,file)).includes(Buffer.from('SYNTHETIC_PRIVATE_')),false);
  } finally {vault.close();rmSync(dir,{recursive:true,force:true});}
});
