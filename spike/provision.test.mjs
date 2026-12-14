import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { DriveSimulator, ProvisionModel, sagaNext } from "./provision-model.mjs";

test("S3 MOCK parallel setup, interruption checkpoints, same sheet on resume", async () => {
  const results = [];
  for (const crashAfter of [undefined, "folder_known", "sheet_known", "tabs_partial", "schema_ready", "ready"]) {
    const drive = new DriveSimulator(); let provision = new ProvisionModel(drive);
    const principal = "synthetic-issuer-subject";
    if (crashAfter) await assert.rejects(provision.run(principal, crashAfter), /SIMULATED_CRASH/);
    const originalSheet = provision.journal.get(principal)?.sheetId;
    // Restart model executor with a serialized copy of metadata; external Drive state survives.
    provision = new ProvisionModel(drive, new Map(JSON.parse(JSON.stringify([...provision.journal]))));
    const [a, b] = await Promise.all([provision.run(principal), provision.run(principal)]);
    assert.equal(a.status, "ready"); assert.equal(a.sheetId, b.sheetId);
    if (originalSheet) assert.equal(a.sheetId, originalSheet);
    assert.equal(drive.search(principal, "database").length, 1); assert.equal(drive.creates, 3);
    assert.equal(drive.schemas.get(a.sheetId).size, 14);
    const source = drive.files.get(a.sheetId); source.name = "renamed"; source.parent = "moved";
    assert.equal((await provision.run(principal)).sheetId, a.sheetId);
    results.push({ checkpoint: crashAfter ?? "parallel_first_setup", status: "PASS_MOCK", creates: drive.creates, databaseCount: 1, tabs: 14 });
  }
  writeFileSync("docs/evidence/02-provisioning-model.json", JSON.stringify(results, null, 2));
});

test("S3 MOCK native create lost response, delayed visibility and multiple candidates freeze", async () => {
  const drive = new DriveSimulator(), provision = new ProvisionModel(drive), principal = "synthetic";
  drive.loseSheetResponse = true;
  assert.equal((await provision.run(principal)).status, "ambiguous");
  const count = drive.creates; drive.hiddenSearches = 3;
  for (let i = 0; i < 3; i++) { assert.equal((await provision.run(principal)).status, "ambiguous"); assert.equal(drive.creates, count); }
  assert.equal((await provision.run(principal)).status, "ready"); assert.equal(drive.creates, count);
  const sheet = drive.search(principal, "database")[0];
  for (const status of ["inaccessible", "trashed", "missing"]) {
    sheet.status = status;
    assert.equal((await provision.run(principal)).status, status); assert.equal(drive.creates, count);
  }
  const duplicateDrive = new DriveSimulator(); duplicateDrive.create("database", principal, "a"); duplicateDrive.create("database", principal, "b");
  assert.equal((await new ProvisionModel(duplicateDrive).run(principal)).status, "multiple_candidates"); assert.equal(duplicateDrive.creates, 2);
});

test("S3 MOCK corrupt existing schema never cleared; upload/event saga resumes link only", async () => {
  const drive = new DriveSimulator(), provision = new ProvisionModel(drive), principal = "synthetic";
  await assert.rejects(provision.run(principal, "sheet_known"));
  const sheet = provision.journal.get(principal).sheetId;
  drive.schemas.set(sheet, new Map([["Tasks", ["id", "private-user-column"]]]));
  assert.equal((await provision.run(principal)).status, "repair_required");
  assert.deepEqual(drive.schemas.get(sheet).get("Tasks"), ["id", "private-user-column"]);
  assert.equal(sagaNext({ externalId: "synthetic-upload", metadataCommitted: false }), "link_existing_only");
  assert.equal(sagaNext({ externalId: "synthetic-event", metadataCommitted: false }), "link_existing_only");
  assert.equal(sagaNext({ unknown: true }), "reconcile_external_marker");
});
