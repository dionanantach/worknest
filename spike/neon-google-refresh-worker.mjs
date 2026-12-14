import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { currentCredential } from '../src/server/control/credential-service.mjs';
import { refreshGoogleToken } from '../src/server/google/token-refresh.mjs';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
process.on('message',async({sequence,binding})=>{
  try{const result=await currentCredential(vault,control,binding,refreshGoogleToken);process.send?.({sequence,pid:process.pid,status:'ready',refreshed:result.refreshed,revision:result.credential.revision});}
  catch(error){process.send?.({sequence,pid:process.pid,status:['RECONNECT_REQUIRED','REFRESH_OUTCOME_CHECKING'].includes(error.message)?error.message:'DEPENDENCY_UNAVAILABLE'});}
});
