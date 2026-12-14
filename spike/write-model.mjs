// Simulator only. The in-memory queue deliberately DOES NOT prove provider durability.
import { createHash } from "node:crypto";
export function canonical(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object") return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  throw new Error("VALIDATION");
}
export const commandHash = command => createHash("sha256").update(canonical(command)).digest("hex");
export const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
export class GoogleSimulator {
  constructor() { this.rows = new Map(); this.markers = new Map(); this.trace = []; this.calls = 0; this.reads = 0; this.holds = new Map(); this.terminal = new Set(); }
  read(key) { this.reads++; return this.rows.get(key) ?? { version: 1, value: 0 }; }
  apply(key, command, op) {
    // No CAS/fencing/dedup here: Google accepts writes independently of model journal.
    this.rows.set(key, { version: command.expectedVersion + 1, value: command.value });
    this.markers.set(op, (this.markers.get(op) ?? 0) + 1); this.trace.push({ operation: op, event: "apply", time: performance.now() });
  }
  async submit(key, command, op) {
    this.calls++; this.trace.push({ operation: op, event: "submit", time: performance.now() });
    if (command.fault === "delayed_apply" || command.fault === "hang") {
      const hold = deferred(); this.holds.set(op, hold);
      hold.promise.then(() => { this.apply(key, command, op); this.terminal.add(op); this.trace.push({ operation: op, event: "terminal", time: performance.now() }); });
      throw new Error("OUTCOME_UNKNOWN");
    }
    this.apply(key, command, op); this.terminal.add(op);
    if (command.fault === "lost_response" || command.fault === "crash_after_apply") throw new Error("OUTCOME_UNKNOWN");
    this.trace.push({ operation: op, event: "response", time: performance.now() });
  }
  release(op) { this.holds.get(op)?.resolve(); }
}
export class WriteModel {
  constructor(google) { this.google = google; this.journal = new Map(); this.tails = new Map(); this.frozen = new Map(); this.focus = new Map(); this.available = true; this.queueWaits = []; }
  key(principal, id) { return JSON.stringify([principal, id]); }
  status(principal, id) { const row = this.journal.get(this.key(principal, id)); return row ? { status: row.statusCode ?? (row.stage === "committed" ? 200 : row.stage === "conflict" ? 409 : 202), stage: row.stage, version: row.version } : { status: 404 }; }
  async submit(principal, command) {
    if (!this.available) return { status: 503, code: "DEPENDENCY_UNAVAILABLE" };
    const key = this.key(principal, command.operationId), hash = commandHash(command);
    const previous = this.journal.get(key);
    if (previous && previous.hash !== hash) return { status: 409, code: "IDEMPOTENCY_MISMATCH" };
    if (previous && previous.stage !== "resubmit_allowed") return this.status(principal, command.operationId);
    if (this.frozen.has(principal)) return { status: 503, code: "WRITE_OUTCOME_UNKNOWN" };
    if (command.target.startsWith("other-account:")) return { status: 404 };
    const record = { hash, target: command.target, expectedVersion: command.expectedVersion, operationId: command.operationId, stage: "pending" };
    this.journal.set(key, record);
    const before = this.tails.get(principal) ?? Promise.resolve();
    const enqueuedAt = performance.now();
    const current = before.then(async () => {
      this.queueWaits.push(performance.now() - enqueuedAt);
      if (!this.available) { record.stage = "rejected"; record.statusCode = 503; return { status: 503 }; }
      if (this.frozen.has(principal)) { record.stage = "rejected"; record.statusCode = 503; return { status: 503, code: "WRITE_OUTCOME_UNKNOWN" }; }
      const rowKey = this.key(principal, command.target);
      const row = this.google.read(rowKey);
      if (row.version !== command.expectedVersion) { record.stage = "conflict"; record.version = row.version; return { status: 409, code: "CONFLICT", version: row.version }; }
      if (command.kind === "focus") {
        const slots = this.focus.get(principal) ?? [];
        if (slots.length >= 3 || slots.includes(command.target)) { record.stage = "rejected"; record.statusCode = 422; return { status: 422 }; }
      }
      try {
        if (command.fault === "crash_before_submit") throw new Error("OUTCOME_UNKNOWN");
        record.stage = "submitted";
        await this.google.submit(rowKey, command, command.operationId);
        if (command.kind === "focus") this.focus.set(principal, [...(this.focus.get(principal) ?? []), command.target]);
        record.stage = "committed"; record.version = command.expectedVersion + 1;
        return { status: 200, stage: record.stage, version: record.version };
      } catch {
        record.stage = "outcome_unknown"; this.frozen.set(principal, command.operationId);
        return { status: 202, stage: record.stage };
      }
    });
    this.tails.set(principal, current.then(() => undefined));
    return current;
  }
  reconcile(principal, operationId, proof) {
    const record = this.journal.get(this.key(principal, operationId));
    if (!record || this.frozen.get(principal) !== operationId) return { status: 404 };
    // Synthetic oracle only. A real implementation needs external evidence of BOTH.
    if (!proof?.callerTerminated || !proof?.downstreamTerminal) return { status: 202 };
    if (this.google.markers.has(operationId)) {
      record.stage = "committed"; record.version = record.expectedVersion + 1;
    } else if (proof.provenNeverSubmitted) record.stage = "resubmit_allowed";
    else return { status: 202 };
    this.frozen.delete(principal); return this.status(principal, operationId);
  }
}
