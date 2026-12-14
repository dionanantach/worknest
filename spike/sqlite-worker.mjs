import { LocalControlStore } from "../src/server/control/local-store.mjs";
const store = new LocalControlStore(process.argv[2]);
process.on("message", ({ id, binding, operation, hash }) => {
  const result = store.claim(binding, operation, hash);
  // The claim capability must stay with executor; do not send it to clients/evidence.
  process.send({ id, status: result.status, pid: process.pid });
});
