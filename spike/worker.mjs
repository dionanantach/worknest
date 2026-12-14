// Independent request process. IPC carries only synthetic test inputs in memory.
process.on("message", async ({ sequence, url, session, path, body, pauseBefore = 0 }) => {
  try {
    if (pauseBefore) await new Promise(resolve => setTimeout(resolve, pauseBefore));
    const response = await fetch(`${url}${path}`, { method: "POST", headers: { "Content-Type": "application/json", "x-test-session": session, "x-test-worker": process.argv[2], "x-test-pid": String(process.pid) }, body: JSON.stringify(body) });
    const result = await response.json();
    process.send?.({ sequence, result });
  } catch { process.send?.({ sequence, result: { status: 503 } }); }
});
