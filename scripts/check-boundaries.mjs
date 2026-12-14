import { readdirSync, readFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";
const walk = dir => readdirSync(dir).flatMap(name => { const path = `${dir}/${name}`; return statSync(path).isDirectory() ? walk(path) : [path]; });
for (const path of walk("src/components")) {
  const text = readFileSync(path, "utf8");
  assert.doesNotMatch(text, /(?:from\s+["'][^"']*server\/|googleapis|GOOGLE_CLIENT_SECRET|VAULT_KEYRING|localStorage\.|sessionStorage\.|indexedDB\.)/, `${path}: boundary violation`);
}
const banned = ["SYNTHETIC_ACCESS", "SYNTHETIC_REFRESH", "GOOGLE_CLIENT_SECRET", "VAULT_KEYRING", "SESSION_HASH_SECRET"];
for (const path of walk(".next/static").filter(path => /\.(js|html|json)$/.test(path))) {
  const content = readFileSync(path, "utf8");
  for (const marker of banned) assert.equal(content.includes(marker), false, `${path}: server/test material in public bundle`);
}
console.log("PASS: demo components do not import server modules or persist workspace state; public bundle excludes server config/test credential sentinels.");
