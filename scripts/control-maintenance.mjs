import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { pruneOperationalLogs } from '../src/server/security/operational-log.mjs';
import { maintainControl } from '../src/server/control/retention.mjs';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
async function run(){try{console.log('Control retention counts:',JSON.stringify({control:await maintainControl(vault),logs:pruneOperationalLogs()}));}catch{console.log('Control retention unavailable; unresolved metadata retained.');if(!process.argv.includes('--watch'))process.exitCode=1;}}
await run();if(process.argv.includes('--watch')){let running=false;setInterval(async()=>{if(running)return;running=true;try{await run();}finally{running=false;}},60000);}
