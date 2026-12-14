import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const baseline = JSON.parse(readFileSync("docs/evidence/baseline-sha256.json", "utf8"));
for (const [path, hash] of Object.entries(baseline).filter(([path]) => path.startsWith("references/") || path.startsWith("prompts/") || path === "AGENTS.md")) {
  let bytes=readFileSync(path);
  if (path==='AGENTS.md' && bytes.includes(Buffer.from('<!-- BEGIN:nextjs-agent-rules -->'))) {
    const require=createRequire(import.meta.url);
    assert.equal(require('next/dist/server/lib/generate-agent-files.js').hasCurrentAgentRules(process.cwd()),true,'Unexpected Next managed rules');
    const content=bytes.toString();
    assert.equal(content.split('<!-- END:nextjs-agent-rules -->')[1].trim(),'','Unexpected content after Next managed rules');
    bytes=Buffer.from(content.split('<!-- BEGIN:nextjs-agent-rules -->')[0].trimEnd()+'\n');
  }
  assert.equal(createHash("sha256").update(bytes).digest("hex"), hash, `${path} changed`);
}
console.log("PASS: references/prompts and original AGENTS prefix preserved; installed Next managed block validated separately.");
