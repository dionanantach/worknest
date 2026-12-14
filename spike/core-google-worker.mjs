import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { mutateWorkspace } from '../src/server/workspace/service.mjs';
import { performance } from 'node:perf_hooks';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
process.on('message',async({sequence,binding,command})=>{
 const started=performance.now();let google;
 try{
  const pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding} AND stage='ready'`)[0];if(!pointer||!await vault.credential(binding))throw Object.assign(Error('UNAVAILABLE'),{status:404});
  google=new DevelopmentGoogleRepository(vault,binding);const repository=new SheetsWorkspaceRepository(google,pointer,binding);
  const result=await mutateWorkspace({vault,control,repository,pointer,binding,command});
  process.send({sequence,pid:process.pid,status:result.status,replayed:!!result.replayed,resultingVersion:result.resultingVersion,elapsedMs:performance.now()-started,counts:google.counts});
 }catch(error){process.send({sequence,pid:process.pid,status:error.status??503,code:error.code??'DEPENDENCY_UNAVAILABLE',elapsedMs:performance.now()-started,counts:google?.counts});}
});
