import { writeFileSync,existsSync } from 'node:fs';
const required=['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','APP_ORIGIN','CONTROL_PROVIDER','CONTROL_DATABASE_URL','VAULT_ACTIVE_KEY_VERSION','VAULT_KEYRING','SESSION_HASH_SECRET'];
const fields=Object.fromEntries(required.map(name=>[name,!!process.env[name]&&!process.env[name].startsWith('replace-')]));
const configured=Object.values(fields).every(Boolean)&&process.env.CONTROL_PROVIDER==='neon-development';
const evidence=['02-neon-migration.json','02-google-live-races.json','02-google-refresh-live.json','02-two-next-servers.json','02-neon-google-faults.json','02-workspace-validation.json'];
writeFileSync('docs/evidence/02-live-readiness.json',JSON.stringify({status:configured?'CONFIGURED_DEVELOPMENT_GATE_REVIEW_REQUIRED':'BLOCKED',fields,selectedAdapter:'Neon primary Postgres',evidencePresent:Object.fromEntries(evidence.map(name=>[name,existsSync('docs/evidence/'+name)])),note:'Presence check only, no credentials printed and no network calls. Evidence existence is not gate PASS. Actual integration results and mandatory matrix reviewed in phase report.'},null,2));
console.log(configured?'Development configured; gate evidence review required. No secret values output.':'BLOCKED: development configuration missing. No secret values output.');if(!configured)process.exitCode=2;
