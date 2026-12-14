// TEST-ONLY fake Drive/Sheets and resumable journal. No Google library, token or live API.
import { randomUUID } from "node:crypto";
import { headers } from "../src/server/schema.ts";
export class DriveSimulator {
  constructor() { this.files = new Map(); this.schemas = new Map(); this.creates = 0; this.hiddenSearches = 0; this.loseSheetResponse = false; }
  create(role, principal, operation) {
    const file = { id: randomUUID(), role, principal, operation, name: `synthetic-${role}`, status: "accessible" };
    this.files.set(file.id, file); this.creates++;
    if (role === "database" && this.loseSheetResponse) { this.loseSheetResponse = false; throw new Error("AMBIGUOUS_CREATE"); }
    return file.id;
  }
  search(principal, role, operation) {
    if (this.hiddenSearches > 0) { this.hiddenSearches--; return []; }
    return [...this.files.values()].filter(file => file.principal === principal && file.role === role && (!operation || file.operation === operation) && file.status !== "trashed");
  }
}
export class ProvisionModel {
  constructor(drive, journal = new Map()) { this.drive = drive; this.journal = journal; this.running = new Map(); }
  run(principal, crashAfter) {
    if (this.running.has(principal)) return this.running.get(principal);
    const running = Promise.resolve().then(() => this.advance(principal, crashAfter)).finally(() => this.running.delete(principal));
    this.running.set(principal, running); return running;
  }
  advance(principal, crashAfter) {
    let journal = this.journal.get(principal);
    if (!journal) { journal = { operation: randomUUID(), stage: "detecting", ambiguous: false }; this.journal.set(principal, journal); }
    const checkpoint = stage => { journal.stage = stage; if (crashAfter === stage) throw new Error("SIMULATED_CRASH"); };
    if (journal.sheetId) {
      const file = this.drive.files.get(journal.sheetId);
      if (!file || file.status !== "accessible") return { status: file?.status ?? "missing" };
      if (file.principal !== principal) return { status: "account_mismatch" };
      if (journal.stage === "ready") return { status: "ready", sheetId: file.id };
    }
    if (journal.ambiguous) {
      const candidates = this.drive.search(principal, "database", journal.operation);
      if (candidates.length !== 1) return { status: candidates.length ? "multiple_candidates" : "ambiguous" };
      journal.sheetId = candidates[0].id; journal.ambiguous = false;
    }
    if (!journal.sheetId) {
      const candidates = this.drive.search(principal, "database");
      if (candidates.length > 1) return { status: "multiple_candidates" };
      if (candidates.length === 1) journal.sheetId = candidates[0].id;
    }
    if (!journal.sheetId) {
      if (!journal.folderId) {
        journal.folderId = this.drive.create("workspace-folder", principal, journal.operation); checkpoint("folder_known");
      }
      if (!journal.attachmentsId) journal.attachmentsId = this.drive.create("attachments", principal, journal.operation);
      // Persist ambiguous before sending native create. Crash/lost response cannot cause blind recreate.
      journal.ambiguous = true;
      try { journal.sheetId = this.drive.create("database", principal, journal.operation); journal.ambiguous = false; }
      catch { return { status: "ambiguous" }; }
      checkpoint("sheet_known");
    }
    const schema = this.drive.schemas.get(journal.sheetId) ?? new Map(); this.drive.schemas.set(journal.sheetId, schema);
    for (const [tab, columns] of Object.entries(headers)) {
      if (!schema.has(tab)) schema.set(tab, [...columns]);
      if (crashAfter === "tabs_partial" && schema.size === 7) throw new Error("SIMULATED_CRASH");
      const actual = schema.get(tab);
      if (columns.some(header => !actual.includes(header)) || new Set(actual).size !== actual.length) return { status: "repair_required" };
    }
    checkpoint("schema_ready");
    journal.schemaVersion = 1; checkpoint("ready");
    return { status: "ready", sheetId: journal.sheetId };
  }
}
export function sagaNext({ externalId, metadataCommitted, unknown }) {
  if (unknown) return "reconcile_external_marker";
  if (externalId && !metadataCommitted) return "link_existing_only";
  return metadataCommitted ? "committed" : "create_external_once";
}
