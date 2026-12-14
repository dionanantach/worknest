import { DatabaseSync } from 'node:sqlite';
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

// Actual development persistence. Keys are supplied by server configuration, never DB/browser.
export class PersistentVault {
  constructor(path, keys, activeKey, hashSecret) {
    if (!keys[activeKey] || Buffer.from(keys[activeKey], 'hex').length !== 32 || hashSecret.length < 32) throw new Error('CONFIGURATION');
    this.keys = keys; this.activeKey = activeKey; this.hashSecret = hashSecret;
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS credentials(binding TEXT PRIMARY KEY, revision INTEGER NOT NULL, revoked INTEGER NOT NULL, encrypted TEXT);
      CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,binding TEXT NOT NULL,created INTEGER NOT NULL,seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS oauth_pending(hash TEXT PRIMARY KEY,expires INTEGER NOT NULL,encrypted TEXT NOT NULL);`);
  }
  hash(value) { return createHmac('sha256', this.hashSecret).update(value).digest('hex'); }
  seal(binding, value) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', Buffer.from(this.keys[this.activeKey], 'hex'), iv);
    cipher.setAAD(Buffer.from(binding));
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return JSON.stringify({ key: this.activeKey, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), ciphertext: ciphertext.toString('base64') });
  }
  open(binding, value) {
    const e = JSON.parse(value), key = this.keys[e.key]; if (!key) throw new Error('KEY_UNAVAILABLE');
    const decipher = createDecipheriv('aes-256-gcm', Buffer.from(key, 'hex'), Buffer.from(e.iv, 'base64'));
    decipher.setAAD(Buffer.from(binding)); decipher.setAuthTag(Buffer.from(e.tag, 'base64'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(e.ciphertext, 'base64')), decipher.final()]).toString());
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  credential(binding) {
    const row = this.db.prepare('SELECT * FROM credentials WHERE binding=?').get(binding);
    return row && !row.revoked ? { revision: row.revision, value: this.open(binding, row.encrypted) } : null;
  }
  // Explicit fresh login can establish a new grant. Refresh must use compare-and-swap instead.
  login(binding, value) {
    return this.transaction(() => {
      const old = this.credential(binding);
      const current = this.db.prepare('SELECT revision FROM credentials WHERE binding=?').get(binding);
      const revision = (current?.revision ?? 0) + 1;
      const merged = { ...value, refresh_token: value.refresh_token ?? old?.value.refresh_token };
      this.db.prepare('INSERT INTO credentials VALUES (?,?,0,?) ON CONFLICT(binding) DO UPDATE SET revision=excluded.revision,revoked=0,encrypted=excluded.encrypted').run(binding, revision, this.seal(binding, merged));
      return revision;
    });
  }
  refreshCommit(binding, expectedRevision, value) {
    return this.transaction(() => {
      const old = this.credential(binding);
      if (!old || old.revision !== expectedRevision) return false;
      const merged = { ...old.value, ...value, refresh_token: value.refresh_token ?? old.value.refresh_token };
      return this.db.prepare('UPDATE credentials SET revision=revision+1,encrypted=? WHERE binding=? AND revision=? AND revoked=0').run(this.seal(binding, merged), binding, expectedRevision).changes === 1;
    });
  }
  issueSession(binding, now = Date.now()) {
    if (!this.credential(binding)) throw new Error('SESSION_EXPIRED');
    const id = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run(this.hash(id), binding, now, now); return id;
  }
  authorize(id, now = Date.now()) {
    if (typeof id !== 'string' || id.length !== 43) return null;
    return this.transaction(() => {
      const s = this.db.prepare('SELECT * FROM sessions WHERE hash=?').get(this.hash(id));
      if (!s || now < s.created || now - s.seen >= 86400000 || now - s.created >= 604800000 || !this.credential(s.binding)) return null;
      this.db.prepare('UPDATE sessions SET seen=? WHERE hash=?').run(now, s.hash); return s.binding;
    });
  }
  logout(id) { this.db.prepare('DELETE FROM sessions WHERE hash=?').run(this.hash(id)); }
  revoke(binding) {
    this.transaction(() => {
      this.db.prepare('UPDATE credentials SET revision=revision+1,revoked=1,encrypted=NULL WHERE binding=?').run(binding);
      this.db.prepare('DELETE FROM sessions WHERE binding=?').run(binding);
    });
  }
  pending(value, now = Date.now()) {
    const id = randomBytes(32).toString('base64url'), hash = this.hash(id);
    this.db.prepare('DELETE FROM oauth_pending WHERE expires<=?').run(now);
    this.db.prepare('INSERT INTO oauth_pending VALUES (?,?,?)').run(hash, now + 600000, this.seal(hash, value)); return id;
  }
  consumePending(id, now = Date.now()) {
    const hash = this.hash(id ?? '');
    const row = this.db.prepare('DELETE FROM oauth_pending WHERE hash=? RETURNING *').get(hash);
    return row && row.expires > now ? this.open(hash, row.encrypted) : null;
  }
  close() { this.db.close(); }
}
