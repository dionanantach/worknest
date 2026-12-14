import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { uploadDocument } from '../src/server/documents/service.mjs';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
process.on('message',async({binding,operationId,documentId})=>{
 try{
  const pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding} AND stage='ready'`)[0],google=new DevelopmentGoogleRepository(vault,binding),repository=new SheetsWorkspaceRepository(google,pointer,binding),claim=control.claim.bind(control),request=google.request.bind(google);
  control.claim=async(...args)=>{const result=await claim(...args);if(result.status==='claimed')process.send({stage:'claimed',pid:process.pid,capability:result.capability});return result;};
  google.request=async(service,path,options)=>{const result=await request(service,path,options);if(service==='driveUpload'){process.send({stage:'google_applied',pid:process.pid});throw Error('SYNTHETIC_LOST_RESPONSE');}return result;};
  const result=await uploadDocument({vault,control,google,repository,binding,pointer},{operationId,documentId,expectedVersion:0,name:'Synthetic lost upload.txt',mime:'text/plain',bytes:Buffer.from('Synthetic lost-response upload fixture')});
  process.send({stage:'returned',pid:process.pid,status:result.status,counts:google.counts});
 }catch{process.send({stage:'failed',pid:process.pid});}
});
