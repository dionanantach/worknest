import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fork } from "node:child_process";
import { once } from "node:events";
import { LocalControlStore } from "../src/server/control/local-store.mjs";
test("real SQLite control: two processes race 100 lanes, restart preserves frozen pending", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pw-control-")), path = join(dir, "control.sqlite");
  let initial = new LocalControlStore(path); initial.close();
  const workers = ["A", "B"].map(() => fork(new URL("./sqlite-worker.mjs", import.meta.url), [path], { stdio: ["ignore", "ignore", "ignore", "ipc"] }));
  let sequence = 0; const traces = [];
  const call = (worker, binding, operation, hash = "synthetic-hash") => new Promise(resolve => {
    const id = ++sequence;
    const handler = result => { if (result.id === id) { worker.off("message", handler); traces.push({ id, status: result.status, pid: result.pid }); resolve(result); } };
    worker.on("message", handler); worker.send({ id, binding, operation, hash });
  });
  try {
    for (let i = 0; i < 100; i++) {
      const results = await Promise.all([call(workers[0], `lane-${i}`, "a"), call(workers[1], `lane-${i}`, "b")]);
      assert.deepEqual(results.map(r => r.status).sort(), ["claimed", "frozen"]);
    }
    for (const worker of workers) { const exited = once(worker, "exit"); worker.kill("SIGKILL"); await exited; }
    initial = new LocalControlStore(path);
    assert.equal(initial.claim("lane-0", "successor", "hash").status, "frozen");
    const claim = initial.claim("terminal-lane", "intent", "hash");
    assert.equal(initial.claim("terminal-lane", "intent", "different").status, "mismatch");
    assert.throws(() => initial.finishKnownTerminal("terminal-lane", "intent", "wrong"), /FORBIDDEN/);
    initial.finishKnownTerminal("terminal-lane", "intent", claim.capability);
    assert.equal(initial.claim("terminal-lane", "intent", "hash").status, "terminal");
    assert.equal(initial.claim("terminal-lane", "next", "hash").status, "claimed");
    initial.close();
    assert.equal(new Set(traces.map(t => t.pid)).size, 2);
    writeFileSync("docs/evidence/02-sqlite-provider.json", JSON.stringify({ status: "PASS_LOCAL_CONTROL_SUBSET", races: 100, traces, restartPendingRemainedFrozen: true, googleCalls: 0, productionExecutorProof: false }, null, 2));
  } finally { for (const worker of workers) if (!worker.killed) worker.kill(); rmSync(dir, { recursive: true, force: true }); }
});
