// Local development runner. No deployment, paid scheduler, stored productivity copy or public endpoint.
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { maintainControl } from '../src/server/control/retention.mjs';
import { pruneOperationalLogs } from '../src/server/security/operational-log.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { maintainWorkspace } from '../src/server/account/maintenance.mjs';
import { randomUUID } from 'node:crypto';
if(process.env.APP_ENV!=='local'||process.env.CONTROL_PROVIDER!=='neon-development')throw Error('LOCAL_DEVELOPMENT_ONLY');
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
let running=false;
async function run(){if(running)return;running=true;try{
 const counts={control:await maintainControl(vault),logs:pruneOperationalLogs(),workspaces:{checked:0,maintained:0,checking:0,unavailable:0}};
 const pointers=await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' AND manual_paused=false AND lifecycle_operation IS NULL`;
 for(const p of pointers)try{counts.workspaces.checked++;const credential=await vault.credential(p.binding);if(!credential){counts.workspaces.unavailable++;continue;}const google=new DevelopmentGoogleRepository(vault,p.binding),repository=new SheetsWorkspaceRepository(google,p,p.binding),result=await maintainWorkspace({vault,control,google,repository,binding:p.binding,pointer:p},{operationId:randomUUID(),expectedVersion:1});if(result.status===200)counts.workspaces.maintained++;else counts.workspaces.checking++;}catch{counts.workspaces.unavailable++;}
 console.log('Local maintenance completed:',JSON.stringify(counts));
 }catch{console.log('Local maintenance unavailable; no bypass or forced unlock.');if(!process.argv.includes('--watch'))process.exitCode=1;}finally{running=false;}}
await run();
if(process.argv.includes('--watch')){
 // Hourly allows idle suspension between runs; this is not a hosted/always-on guarantee.
 const timer=setInterval(run,3600000);for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{clearInterval(timer);process.exitCode=0;});
 console.log('Local hourly maintenance active while this process runs. Offline-host physical purge is not claimed.');
}
