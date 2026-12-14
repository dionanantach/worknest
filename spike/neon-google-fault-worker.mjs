// Dedicated synthetic G02 fault worker, never a public recovery endpoint.
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
const control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
process.on('message',async message=>{
  if(message.type!=='run')return;
  const {binding,lane,operation,hash,mode}=message;
  try{
    const claim=await control.claim(lane,operation,hash);
    if(claim.status!=='claimed')return process.send({stage:claim.status,pid:process.pid});
    process.send({stage:'claimed',capability:claim.capability,pid:process.pid});
    if(mode==='before-submit')return;
    await control.submitted(lane,operation,claim.capability);
    process.send({stage:'submitted',pid:process.pid});
    if(mode==='delayed-apply')await new Promise(resolve=>process.once('message',resolve));
    const pointer=(await vault.sql`SELECT sheet FROM pw_control.bindings WHERE binding=${binding} AND stage='ready'`)[0];
    if(!pointer)throw Error('MISSING_POINTER');
    const google=new DevelopmentGoogleRepository(vault,binding);
    await google.request('sheets',`spreadsheets/${pointer.sheet}:batchUpdate`,{method:'POST',body:{requests:[{updateCells:{start:{sheetId:9000,rowIndex:4,columnIndex:0},rows:[{values:[{userEnteredValue:{stringValue:operation}}]}],fields:'userEnteredValue'}}]}});
    process.send({stage:'applied',pid:process.pid,counts:google.counts});
    if(mode==='lost-response')return; // simulate response to caller/journal lost after Google response
    await control.finishKnownTerminal(lane,operation,claim.capability,{httpStatus:200});
    process.send({stage:'terminal',pid:process.pid});
  }catch{process.send({stage:'unknown',pid:process.pid});}
});
