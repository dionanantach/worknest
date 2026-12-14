import { createHash,randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
export async function currentCredential(vault,control,binding,upstream){
  const previous=await vault.credential(binding);
  if(!previous)throw Error('RECONNECT_REQUIRED');
  if(previous.value.expires_at>Date.now()+30000)return {credential:previous,refreshed:false};
  if(!previous.value.refresh_token)throw Error('RECONNECT_REQUIRED');
  const intents=await vault.sql`INSERT INTO pw_control.refresh_intents(binding,revision,operation) VALUES(${binding},${previous.revision},${randomUUID()})
    ON CONFLICT(binding,revision) DO UPDATE SET binding=excluded.binding RETURNING operation`;
  const operation=intents[0].operation,lane='refresh:'+binding;
  const hash=createHash('sha256').update(JSON.stringify(['refresh',binding,previous.revision])).digest('hex');
  const claim=await control.claim(lane,operation,hash);
  if(claim.status!=='claimed'){
    for(let i=0;i<30;i++){
      const latest=await vault.credential(binding);
      if(!latest)throw Error('RECONNECT_REQUIRED');
      if(latest.revision>previous.revision&&latest.value.expires_at>Date.now()+30000)return {credential:latest,refreshed:false};
      await delay(100);
    }
    throw Error('REFRESH_OUTCOME_CHECKING');
  }
  await control.submitted(lane,operation,claim.capability);
  let response;
  try{response=await upstream(previous.value.refresh_token);}
  catch(error){
    if(error?.error==='invalid_grant'){
      await vault.revokeIfRevision(binding,previous.revision);
      await control.finishKnownTerminal(lane,operation,claim.capability,{httpStatus:401});
      throw Error('RECONNECT_REQUIRED');
    }
    // Never retry an unknown refresh or unlock its lane by timer.
    throw Error('REFRESH_OUTCOME_CHECKING');
  }
  if(!response?.access_token||!Number.isFinite(response.expires_at))throw Error('REFRESH_OUTCOME_CHECKING');
  const committed=await vault.refreshCommit(binding,previous.revision,response);
  await control.finishKnownTerminal(lane,operation,claim.capability,{httpStatus:committed?200:401});
  if(!committed)throw Error('RECONNECT_REQUIRED');
  return {credential:await vault.credential(binding),refreshed:true};
}
