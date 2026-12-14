// G02 scratch-cell executor only: never edits core productivity tabs.
import { PersistentVault } from '../src/server/control/vault.mjs';
import { LocalControlStore } from '../src/server/control/local-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { createHash } from 'node:crypto';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { setTimeout as delay } from 'node:timers/promises';
const path='.local-control/control.sqlite';
const remote=process.env.CONTROL_PROVIDER==='neon-development';
const v=remote?new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET):new PersistentVault(path,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
const control=remote?new NeonControlStore(process.env.CONTROL_DATABASE_URL):new LocalControlStore(path);
process.on('message',async({sequence,binding,operation,expectedVersion,value})=>{
  const result=(httpStatus,extra={})=>process.send?.({sequence,pid:process.pid,httpStatus,...extra});
  try {
    const pointer=remote?(await v.sql`SELECT sheet FROM pw_control.bindings WHERE binding=${binding} AND stage='ready'`)[0]:control.db.prepare("SELECT sheet FROM setup_bindings WHERE binding=? AND stage='ready'").get(binding);
    if(!pointer||!await v.credential(binding))return result(404);
    const hash=createHash('sha256').update(JSON.stringify({expectedVersion,value})).digest('hex');
    let claim;
    for(let i=0;i<100;i++){
      claim=await control.claim('workspace:'+binding,operation,hash);
      if(claim.status!=='frozen')break;
      await delay(50);
    }
    if(claim.status==='mismatch')return result(409,{code:'IDEMPOTENCY_MISMATCH'});
    if(claim.status==='terminal')return result(claim.result.httpStatus,{replayed:true});
    if(claim.status!=='claimed')return result(202);
    const google=new DevelopmentGoogleRepository(v,binding);
    const row=await google.request('sheets',`spreadsheets/${pointer.sheet}/values/${encodeURIComponent('_Spike!A2:C2')}`);
    const version=Number(row.values?.[0]?.[0]??1);
    if(version!==expectedVersion){await control.finishKnownTerminal('workspace:'+binding,operation,claim.capability,{httpStatus:409,resultingVersion:version});return result(409,{googleCounts:google.counts});}
    if(remote)await control.submitted('workspace:'+binding,operation,claim.capability);
    await google.request('sheets',`spreadsheets/${pointer.sheet}:batchUpdate`,{method:'POST',body:{requests:[{updateCells:{start:{sheetId:9000,rowIndex:1,columnIndex:0},rows:[{values:[{userEnteredValue:{numberValue:version+1}},{userEnteredValue:{numberValue:value}},{userEnteredValue:{stringValue:operation}}]}],fields:'userEnteredValue'}}]}});
    await control.finishKnownTerminal('workspace:'+binding,operation,claim.capability,{httpStatus:200,resultingVersion:version+1});
    return result(200,{googleCounts:google.counts});
  }catch{return result(202,{code:'WRITE_OUTCOME_UNKNOWN'});} // no retry/release on uncertain network result
});
