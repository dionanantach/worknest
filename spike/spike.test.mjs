import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { fork } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { writeFileSync, mkdirSync } from "node:fs";
import { VaultModel } from "./vault-model.mjs";
import { GoogleSimulator, WriteModel, deferred, commandHash } from "./write-model.mjs";
import { mapHeaders, parseRow, headers, literalCell, buildIdIndex } from "../src/server/schema.ts";
import { planSetup, collectDiscovery } from "../src/server/provisioning.ts";
import { errorEnvelope } from "../src/server/errors.ts";

const evidence = path => `docs/evidence/${path}`;
mkdirSync("docs/evidence", { recursive: true });
const principal = subject => JSON.stringify(["https://accounts.google.com", subject]);
const command = (overrides = {}) => ({ operationId: randomUUID(), target: "counter", expectedVersion: 1, value: 2, kind: "edit", ...overrides });

test("S1 subset: opaque IDs, hashes, expiry, AES tamper/account binding and key rotation", () => {
  const vault = new VaultModel(), a = principal("synthetic-a"), b = principal("synthetic-b"), now = 1000;
  const id = vault.issue(a, now);
  assert.equal(Buffer.from(id, "base64url").length, 32);
  assert.equal(vault.sessions.has(id), false);
  assert.equal(vault.authorize(id, now + 1), a);
  assert.equal(vault.authorize(id, now + 24 * 3600000 + 1), null);
  const rolling = vault.issue(a, now);
  for (let day = 0; day < 7; day++) for (const hour of [0, 12]) assert.equal(vault.authorize(rolling, now + (day * 24 + hour) * 3600000), a);
  assert.equal(vault.authorize(rolling, now + 7 * 24 * 3600000), null);
  const credential = { accessToken: "SYNTHETIC_ACCESS_ONLY", refreshToken: "SYNTHETIC_REFRESH_ONLY", expiry: 0, version: 1 };
  vault.store(a, credential);
  const encrypted = vault.credentials.get(a);
  assert.equal(JSON.stringify(encrypted).includes("SYNTHETIC_"), false);
  assert.throws(() => vault.open(b, encrypted));
  const bytes = Buffer.from(encrypted.encrypted, "base64"); bytes[0] ^= 1;
  assert.throws(() => vault.open(a, { ...encrypted, encrypted: bytes.toString("base64") }));
  vault.rotate("v2", randomBytes(32));
  assert.equal(vault.credentials.get(a).keyVersion, "v2");
  assert.deepEqual(vault.open(a, vault.credentials.get(a)), credential);
  vault.available = false; assert.equal(vault.authorize(rolling), null); assert.throws(() => vault.open(a, encrypted));
});

test("S2 counterexamples: read-version/batch loses update; TTL admits stale writer", async () => {
  const google = new GoogleSimulator(), opA = randomUUID(), opB = randomUUID();
  const a = google.read("row"), b = google.read("row");
  await google.submit("row", command({ expectedVersion: a.version, value: 10 }), opA);
  await google.submit("row", command({ expectedVersion: b.version, value: 20 }), opB);
  assert.deepEqual(google.read("row"), { version: 2, value: 20 }); // both callers believed v1
  const trace = [{ case: "version-only", reads: [a.version, b.version], finalVersion: 2, acknowledgedWrites: 2, lostUpdate: true }];
  // A's lease expires while paused before submission. B acquires a successor lease.
  await google.submit("ttl-row", command({ expectedVersion: 1, value: 20 }), randomUUID());
  await google.submit("ttl-row", command({ expectedVersion: 1, value: 10 }), randomUUID());
  assert.equal(google.read("ttl-row").value, 10);
  trace.push({ case: "ttl-only", order: ["A paused", "TTL expired", "B committed", "A resumed and committed stale"], staleWrite: true });
  writeFileSync(evidence("02-counterexamples.json"), JSON.stringify(trace, null, 2));
});

test("schema/provisioning prep: reordered headers, unknown columns, repair/freeze and pagination", async () => {
  const mapping = mapHeaders("Tasks", [...headers.Tasks.toReversed(), "user_extra"]);
  const row = Array.from({ length: mapping.size }, () => ""); row[mapping.get("title")] = "=SUM(1,2)";
  const parsed = parseRow(mapping, row);
  assert.equal(parsed.title, "=SUM(1,2)"); assert.equal(parsed.user_extra, null);
  assert.throws(() => mapHeaders("Tasks", ["id", "id"]), /SCHEMA/);
  assert.throws(() => mapHeaders("Tasks", headers.Tasks.filter(h => h !== "version")), /SCHEMA/);
  const id = randomUUID(); assert.throws(() => buildIdIndex([{ id, version: 1 }, { id, version: 2 }]), /SCHEMA/);
  assert.throws(() => buildIdIndex([{ id: "row-2", version: 1 }]), /SCHEMA/);
  for (const value of ["=1+1", "\t@SUM(A1)", " +x", "<script>literal</script>", "Unicode ☕\nbaris kedua"]) assert.equal(literalCell(value).userEnteredValue.stringValue, value);
  assert.equal(literalCell(false).userEnteredValue.boolValue, false); assert.equal(literalCell(2).userEnteredValue.numberValue, 2); assert.deepEqual(literalCell(null), {});
  assert.throws(() => literalCell(Number.NaN));
  for (const status of ["missing", "inaccessible", "trashed"]) assert.equal(planSetup({ stage: "ready", pointer: { id: "synthetic-sheet", status, bindingMatches: true } }).action, "blocked");
  assert.equal(planSetup({ stage: "detecting", ambiguity: true, discoveryComplete: true, folderId: "folder" }).reason, "SETUP_AMBIGUOUS");
  assert.equal(planSetup({ stage: "detecting", candidates: [{ id: "a", bindingMatches: true }], discoveryComplete: false }).action, "search_all_pages");
  assert.equal(planSetup({ stage: "detecting", candidates: [{ id: "a", bindingMatches: true }, { id: "b", bindingMatches: true }], discoveryComplete: true }).reason, "MULTIPLE_CANDIDATES");
  assert.equal(planSetup({ stage: "sheet_known", sheetId: "same-sheet" }).action, "initialize_missing_schema");
  assert.equal(planSetup({ stage: "schema_ready", sheetId: "same-sheet", schemaValid: true, version: 1 }).sheetId, "same-sheet");
  assert.equal(planSetup({ stage: "ready", pointer: { id: "renamed-moved-sheet", status: "accessible", bindingMatches: true }, schemaValid: true, version: 1 }).action, "ready");
  assert.equal(planSetup({ stage: "ready", pointer: { id: "sheet", status: "accessible", bindingMatches: false }, schemaValid: true, version: 1 }).reason, "ACCOUNT_MISMATCH");
  assert.equal(planSetup({ stage: "schema_ready", sheetId: "sheet", schemaValid: true, version: 2 }).reason, "SCHEMA_REPAIR_REQUIRED");
  const calls = [];
  const discovered = await collectDiscovery(async token => { calls.push(token); return token ? { files: ["b"] } : { files: ["a"], nextPageToken: "page2" }; });
  assert.deepEqual(discovered, ["a", "b"]); assert.deepEqual(calls, [undefined, "page2"]);
  await assert.rejects(collectDiscovery(async () => ({ files: [], nextPageToken: "loop" })));
  assert.equal(errorEnvelope("WRITE_OUTCOME_UNKNOWN", "safe-request").retryable, false);
});

test("S1/S2 MOCK two-process harness: 100 races, duplicates, refresh/revoke, freeze and crash", { timeout: 60000 }, async () => {
  const google = new GoogleSimulator(), model = new WriteModel(google), vault = new VaultModel();
  const a = principal("synthetic-a"), b = principal("synthetic-b"), sessionA = vault.issue(a), sessionB = vault.issue(b);
  const requestTrace = []; let refreshHold;
  const server = createServer(async (request, response) => {
    try {
      const chunks = []; for await (const chunk of request) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      const actor = vault.authorize(request.headers["x-test-session"]);
      requestTrace.push({ worker: request.headers["x-test-worker"], pid: request.headers["x-test-pid"], path: request.url, operation: body.operationId, bytes: Buffer.concat(chunks).length, time: performance.now() });
      let result;
      if (!actor) result = { status: 401 };
      else if (request.url === "/mutate") result = await model.submit(actor, body);
      else if (request.url === "/operation") result = model.status(actor, body.operationId);
      else if (request.url === "/session") result = { status: 200 }; // no principal/credential payload
      else if (request.url === "/refresh") result = await vault.refresh(actor, async () => { if (refreshHold) await refreshHold.promise; return { accessToken: "SYNTHETIC_NEW_ACCESS", expiry: Date.now() + 3600000 }; });
      else result = { status: 404 };
      response.writeHead(result.status, { "Content-Type": "application/json", "Cache-Control": "private, no-store" }); response.end(JSON.stringify(result));
    } catch { response.writeHead(503); response.end('{"status":503}'); }
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}`;
  let sequence = 0;
  const spawn = name => {
    const child = fork(new URL("./worker.mjs", import.meta.url), [name], { stdio: ["ignore", "ignore", "ignore", "ipc"] });
    const pending = new Map();
    child.on("message", ({ sequence, result }) => { pending.get(sequence)?.(result); pending.delete(sequence); });
    child.on("exit", () => { for (const resolve of pending.values()) resolve({ status: "worker_terminated" }); pending.clear(); });
    return { child, call(path, body = {}, session = sessionA, pauseBefore = 0) { const id = ++sequence; return new Promise(resolve => { pending.set(id, resolve); child.send({ sequence: id, url, session, path, body, pauseBefore }); }); } };
  };
  let workerA = spawn("A"), workerB = spawn("B");
  const allWorkers = [workerA, workerB];
  const started = performance.now(), timings = [];
  try {
    const coldStart = performance.now();
    assert.equal((await workerA.call("/session")).status, 200); assert.equal((await workerB.call("/session")).status, 200);
    const coldHarnessSessionMs = performance.now() - coldStart;
    assert.equal((await workerA.call("/session", {}, "invalid-synthetic-id")).status, 401);
    // deterministic schedule seed: alternation; no random network sleeps or timing assertions.
    const seed = 20261130;
    for (let i = 0; i < 100; i++) {
      const target = `race-${i}`, left = command({ target, value: 10 }), right = command({ target, value: 20 });
      const order = (i + seed) % 2 ? [workerA, workerB] : [workerB, workerA];
      const results = await Promise.all([order[0].call("/mutate", left), order[1].call("/mutate", right)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
      assert.equal(google.read(model.key(a, target)).version, 2);
    }
    const same = command({ target: "duplicate-intent" }), before = google.calls;
    const duplicates = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? workerA : workerB).call("/mutate", same)));
    assert.ok(duplicates.every(r => [200, 202].includes(r.status)));
    assert.equal(google.calls - before, 1); assert.equal(google.markers.get(same.operationId), 1);
    assert.equal((await workerB.call("/mutate", { ...same, value: 999 })).code, "IDEMPOTENCY_MISMATCH");
    assert.equal((await workerB.call("/operation", { operationId: same.operationId }, sessionB)).status, 404);
    assert.equal((await workerB.call("/mutate", command({ target: "other-account:secret" }))).status, 404);
    const distinct = await Promise.all([workerA.call("/mutate", command({ target: "left" })), workerB.call("/mutate", command({ target: "right" }))]);
    assert.deepEqual(distinct.map(r => r.status), [200, 200]);
    const paused = workerA.call("/mutate", command({ target: "paused-request" }), sessionA, 50);
    assert.equal((await workerB.call("/mutate", command({ target: "paused-request" }))).status, 200);
    assert.equal((await paused).status, 409);
    const focusResults = await Promise.all(Array.from({ length: 4 }, (_, i) => (i % 2 ? workerA : workerB).call("/mutate", command({ kind: "focus", target: `focus-${i}` }))));
    assert.deepEqual(focusResults.map(r => r.status).sort(), [200, 200, 200, 422]);
    assert.equal(model.focus.get(a).length, 3);
    // Simulated delayed application proves absence of marker cannot unlock.
    const late = command({ target: "late", fault: "delayed_apply" });
    assert.equal((await workerA.call("/mutate", late)).status, 202);
    assert.equal(model.reconcile(a, late.operationId, null).status, 202);
    const blockedBefore = google.calls;
    assert.equal((await workerB.call("/mutate", command({ target: "blocked-successor" }))).status, 503);
    assert.equal(google.calls, blockedBefore);
    // Kill requester A after timeout; coordinator process and delayed downstream survive it.
    const exited = once(workerA.child, "exit"); workerA.child.kill("SIGKILL"); await exited;
    google.release(late.operationId); await Promise.resolve();
    assert.equal(google.markers.get(late.operationId), 1);
    assert.equal(model.reconcile(a, late.operationId, { callerTerminated: true, downstreamTerminal: false }).status, 202);
    assert.equal(model.reconcile(a, late.operationId, { callerTerminated: true, downstreamTerminal: true }).status, 200);
    workerA = spawn("A-restarted"); allWorkers.push(workerA);
    assert.equal((await workerA.call("/session")).status, 200);
    for (const fault of ["lost_response", "crash_after_apply"]) {
      const lost = command({ target: fault, fault });
      assert.equal((await workerA.call("/mutate", lost)).status, 202);
      assert.equal(model.reconcile(a, lost.operationId, { callerTerminated: true, downstreamTerminal: true }).status, 200);
      assert.equal((await workerB.call("/mutate", lost)).status, 200);
      assert.equal(google.markers.get(lost.operationId), 1);
    }
    const notSent = command({ target: "not-sent", fault: "crash_before_submit" });
    const count = google.calls;
    assert.equal((await workerA.call("/mutate", notSent)).status, 202); assert.equal(google.calls, count);
    assert.equal(model.reconcile(a, notSent.operationId, { callerTerminated: true, downstreamTerminal: true }).status, 202);
    assert.equal(model.reconcile(a, notSent.operationId, { callerTerminated: true, downstreamTerminal: true, provenNeverSubmitted: true }).stage, "resubmit_allowed");
    // Don't retry the fault instruction; this model records explicit resubmit permission only.
    model.available = false; const callsBeforeOutage = google.calls;
    assert.equal((await workerA.call("/mutate", command())).status, 503); assert.equal(google.calls, callsBeforeOutage); model.available = true;
    const hung = command({ target: "hang", fault: "hang" });
    assert.equal((await workerB.call("/mutate", hung, sessionB)).status, 202);
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal((await workerA.call("/mutate", command({ target: "hang-successor" }), sessionB)).status, 503);
    assert.equal(model.reconcile(b, hung.operationId, { callerTerminated: true, downstreamTerminal: false }).status, 202);
    vault.store(a, { accessToken: "SYNTHETIC_ACCESS", refreshToken: "SYNTHETIC_REFRESH", expiry: 0, version: 1 });
    refreshHold = deferred();
    const twenty = Array.from({ length: 20 }, (_, i) => (i % 2 ? workerA : workerB).call("/refresh"));
    while (vault.refreshCalls < 1) await new Promise(r => setTimeout(r, 1));
    refreshHold.resolve();
    const refreshed = await Promise.all(twenty);
    assert.ok(refreshed.every(r => r.status === 200 && r.version === 2)); assert.equal(vault.refreshCalls, 1);
    assert.equal(vault.open(a, vault.credentials.get(a)).refreshToken, "SYNTHETIC_REFRESH");
    // refresh-versus-revoke cannot resurrect credentials or sessions.
    vault.store(a, { accessToken: "SYNTHETIC_ACCESS", refreshToken: "SYNTHETIC_REFRESH", expiry: 0, version: 2 });
    refreshHold = deferred(); const pendingRefresh = workerB.call("/refresh");
    while (vault.refreshCalls < 2) await new Promise(r => setTimeout(r, 1));
    vault.revoke(a); refreshHold.resolve();
    assert.equal((await pendingRefresh).status, 401); assert.equal(vault.credentials.has(a), false);
    assert.equal((await workerA.call("/session")).status, 401); assert.equal((await workerB.call("/session")).status, 401);
    // 5 synthetic principals / 10 opaque sessions, 1000 counter rows, 30 measured local calls.
    const sessions = Array.from({ length: 10 }, (_, i) => vault.issue(principal(`perf-${i % 5}`)));
    for (let i = 0; i < 1000; i++) google.rows.set(model.key(principal(`perf-${i % 5}`), `row-${i}`), { version: 1, value: 0 });
    const readBefore = google.reads, writeBefore = google.calls, traceStart = requestTrace.length, queueStart = model.queueWaits.length;
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      assert.equal((await (i % 2 ? workerA : workerB).call("/mutate", command({ target: `row-${i}` }), sessions[i % 10])).status, 200);
      timings.push(performance.now() - start);
    }
    timings.sort((x, y) => x - y);
    const workerIds = [...new Set(requestTrace.map(r => r.pid).filter(Boolean))]; assert.ok(workerIds.length >= 2);
    const journal = JSON.stringify([...model.journal.values()]); assert.equal(journal.includes("SYNTHETIC_ACCESS"), false); assert.equal(journal.includes('"value"'), false);
    assert.equal(commandHash({ b: 2, a: 1 }), commandHash({ a: 1, b: 2 }));
    writeFileSync(evidence("02-two-process-trace.json"), JSON.stringify({ warning: "MOCK ONLY; broker memory is not provider durability or Vercel evidence", seed, races: 100, workerPids: workerIds, requests: requestTrace, google: google.trace }, null, 2));
    const queueTimes = model.queueWaits.slice(queueStart).sort((x, y) => x - y);
    writeFileSync(evidence("02-model-performance.json"), JSON.stringify({ scope: "Mock broker overhead only; not Google latency or PRD full-domain fixture", node: process.version, samples: 30, syntheticPrincipals: 5, sessions: 10, counterRows: 1000, totalHarnessMs: performance.now() - started, coldHarnessSessionMs, warmP50Ms: timings[14], warmP95Ms: timings[28], queueP95Ms: queueTimes[28], requestBodyBytes: requestTrace.slice(traceStart).reduce((sum, row) => sum + row.bytes, 0), simulatedReads: google.reads - readBefore, simulatedWrites: google.calls - writeBefore, liveGoogleCalls: 0 }, null, 2));
  } finally {
    for (const worker of allWorkers) if (!worker.child.killed) worker.child.kill();
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  }
});
