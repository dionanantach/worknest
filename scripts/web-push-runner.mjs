import {NeonVault} from '../src/server/control/neon-vault.mjs';
import {DevelopmentGoogleRepository} from '../src/server/google/development-repository.mjs';
import {SheetsWorkspaceRepository} from '../src/server/workspace/sheets.mjs';
import {dispatchReminders} from '../src/server/push/dispatch.mjs';
if(process.env.APP_ENV!=='local'||process.env.CONTROL_PROVIDER!=='neon-development')throw Error('LOCAL_ONLY');
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
let running=false;
async function run(){if(running)return;running=true;try{const result=await dispatchReminders(vault,async binding=>{
 const pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding} AND stage='ready' AND manual_paused=false AND lifecycle_operation IS NULL`)[0];if(!pointer)throw Error('UNAVAILABLE');
 const google=new DevelopmentGoogleRepository(vault,binding);return (await new SheetsWorkspaceRepository(google,pointer,binding).read()).state;
});console.log('Local push tick:',JSON.stringify(result));}catch{console.log('Local push unavailable; no retries of uncertain deliveries.');}finally{running=false;}}
await run();if(process.argv.includes('--watch')){const timer=setInterval(run,60000);for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{clearInterval(timer);vault.close();});}
