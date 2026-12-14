// TEST MODEL ONLY. Memory control state is not a deployable vault or coordinator.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
const hash = value => createHash("sha256").update(value).digest("hex");
export class VaultModel {
  constructor() { this.keys = new Map([["v1", randomBytes(32)]]); this.activeKey = "v1"; this.credentials = new Map(); this.sessions = new Map(); this.generations = new Map(); this.refreshing = new Map(); this.refreshCalls = 0; this.available = true; }
  seal(principal, value) {
    const iv = randomBytes(12), keyVersion = this.activeKey;
    const cipher = createCipheriv("aes-256-gcm", this.keys.get(keyVersion), iv);
    cipher.setAAD(Buffer.from(principal));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return { keyVersion, iv: iv.toString("base64"), encrypted: encrypted.toString("base64"), tag: cipher.getAuthTag().toString("base64") };
  }
  open(principal, envelope) {
    if (!this.available) throw new Error("DEPENDENCY_UNAVAILABLE");
    const cipher = createDecipheriv("aes-256-gcm", this.keys.get(envelope.keyVersion), Buffer.from(envelope.iv, "base64"));
    cipher.setAAD(Buffer.from(principal)); cipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
    return JSON.parse(Buffer.concat([cipher.update(Buffer.from(envelope.encrypted, "base64")), cipher.final()]).toString());
  }
  issue(principal, now = Date.now()) {
    if (!this.available) throw new Error("DEPENDENCY_UNAVAILABLE");
    const id = randomBytes(32).toString("base64url");
    this.sessions.set(hash(id), { principal, created: now, seen: now, revoked: false });
    return id; // Kept in test process memory; never evidence/logged.
  }
  authorize(id, now = Date.now()) {
    if (!this.available) return null;
    const row = this.sessions.get(hash(id ?? ""));
    if (!row || row.revoked || now - row.seen >= 24 * 3600000 || now - row.created >= 7 * 24 * 3600000 || now < row.created) return null;
    row.seen = now; return row.principal;
  }
  store(principal, value) { this.credentials.set(principal, this.seal(principal, value)); }
  revoke(principal) {
    this.generations.set(principal, (this.generations.get(principal) ?? 0) + 1);
    this.credentials.delete(principal);
    for (const row of this.sessions.values()) if (row.principal === principal) row.revoked = true;
  }
  async refresh(principal, upstream) {
    if (!this.available || !this.credentials.has(principal)) return { status: 401 };
    if (this.refreshing.has(principal)) return this.refreshing.get(principal);
    const generation = this.generations.get(principal) ?? 0;
    const previous = this.open(principal, this.credentials.get(principal));
    if (previous.expiry > Date.now()) return { status: 200, version: previous.version };
    const operation = (async () => {
      this.refreshCalls++;
      try {
        const response = await upstream();
        if (!this.available || generation !== (this.generations.get(principal) ?? 0) || !this.credentials.has(principal)) return { status: 401 };
        const next = { ...previous, ...response, refreshToken: response.refreshToken ?? previous.refreshToken, version: previous.version + 1 };
        this.store(principal, next); return { status: 200, version: next.version };
      } finally { this.refreshing.delete(principal); }
    })();
    this.refreshing.set(principal, operation); return operation;
  }
  rotate(version, key) {
    this.keys.set(version, key); this.activeKey = version;
    for (const [principal, envelope] of this.credentials) this.store(principal, this.open(principal, envelope));
  }
}
