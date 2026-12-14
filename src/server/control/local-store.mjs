// Real persistent development control metadata only. Never deploy a local file to Vercel.
// node:sqlite is experimental on installed Node24: this adapter is a development spike.
import { DatabaseSync } from "node:sqlite";
import { randomBytes, timingSafeEqual } from "node:crypto";
export class LocalControlStore {
  constructor(path) {
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS lanes (binding TEXT PRIMARY KEY, operation TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS operations (binding TEXT NOT NULL, operation TEXT NOT NULL, hash TEXT NOT NULL, capability TEXT NOT NULL, stage TEXT NOT NULL, PRIMARY KEY(binding,operation));`);
    if(!this.db.prepare('PRAGMA table_info(operations)').all().some(c=>c.name==='result')) this.db.exec('ALTER TABLE operations ADD COLUMN result TEXT');
  }
  claim(binding, operation, hash) {
    if (![binding, operation, hash].every(v => typeof v === "string" && v.length > 0 && v.length <= 512)) throw new Error("VALIDATION");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const existing = this.db.prepare("SELECT hash,stage,result FROM operations WHERE binding=? AND operation=?").get(binding, operation);
      if (existing) { this.db.exec("COMMIT"); return { status: existing.hash === hash ? existing.stage : "mismatch",...(existing.hash===hash&&existing.result?{result:JSON.parse(existing.result)}:{}) }; }
      if (this.db.prepare("SELECT operation FROM lanes WHERE binding=?").get(binding)) { this.db.exec("COMMIT"); return { status: "frozen" }; }
      const capability = randomBytes(32).toString("hex");
      this.db.prepare("INSERT INTO lanes VALUES (?,?)").run(binding, operation);
      this.db.prepare("INSERT INTO operations(binding,operation,hash,capability,stage) VALUES (?,?,?,?,?)").run(binding, operation, hash, capability, "pending");
      this.db.exec("COMMIT"); return { status: "claimed", capability };
    } catch (error) { this.db.exec("ROLLBACK"); throw error; }
  }
  // Call ONLY after the executor's actual awaited downstream response is definitely terminal.
  // No timeout-based recovery method or caller-supplied boolean terminal proof exists here.
  finishKnownTerminal(binding, operation, capability, result={httpStatus:200}) {
    if(Object.keys(result).some(k=>!['httpStatus','resultingVersion','entityId'].includes(k))) throw new Error('INVALID_RESULT_METADATA');
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const record = this.db.prepare("SELECT capability,stage FROM operations WHERE binding=? AND operation=?").get(binding, operation);
      const given = Buffer.from(capability ?? ""), expected = Buffer.from(record?.capability ?? "");
      if (!record || record.stage !== "pending" || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error("FORBIDDEN");
      this.db.prepare("UPDATE operations SET stage='terminal',result=? WHERE binding=? AND operation=?").run(JSON.stringify(result),binding, operation);
      this.db.prepare("DELETE FROM lanes WHERE binding=? AND operation=?").run(binding, operation);
      this.db.exec("COMMIT");
    } catch (error) { this.db.exec("ROLLBACK"); throw error; }
  }
  close() { this.db.close(); }
}
