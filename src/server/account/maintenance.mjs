import { randomUUID } from 'node:crypto';
import { coreTables,DomainError,validateCoreState } from '../workspace/domain.mjs';
import { literalCell,mapHeaders,parseRow,validateUuid } from '../schema.ts';
import { claimWorkspace,requestHash } from '../workspace/service.mjs';
const day=86400000;
const sourceTables={document:'Documents',task:'Tasks',project:'Projects',area:'Areas',note:'Notes',daily_log:'DailyLogs'},targetTables={task:'Tasks',project:'Projects',note:'Notes',document:'Documents'};
function groups(indices){const sorted=[...new Set(indices)].sort((a,b)=>a-b),ranges=[];for(const index of sorted){const last=ranges.at(-1);if(last&&last.endIndex===index)last.endIndex++;else ranges.push({startIndex:index,endIndex:index+1});}return ranges.reverse();}
export function planRetention(snapshot,logs,now=Date.now(),{logStart=1,limit=500}={}){
 const remove=Object.fromEntries(coreTables.map(t=>[t,new Set()]));let admitted=0;
 for(const tab of coreTables)for(const row of snapshot.state[tab])if(row.deleted_at&&Date.parse(row.deleted_at)<=now-30*day&&admitted<limit){remove[tab].add(row.id);admitted++;}
 for(const tab of ['Subtasks','DailyFocus'])for(const row of snapshot.state[tab])if(remove.Tasks.has(row.task_id))remove[tab].add(row.id);
 for(const row of snapshot.state.Relations)if(remove[sourceTables[row.source_type]]?.has(row.source_id)||remove[targetTables[row.target_type]]?.has(row.target_id))remove.Relations.add(row.id);
 const next=structuredClone(snapshot.state),requests=[],counts={};for(const tab of coreTables){const indices=[];for(const id of remove[tab]){const index=snapshot.positions[tab].get(id);if(!Number.isSafeInteger(index)||index<1)throw new DomainError('SCHEMA_REPAIR_REQUIRED',409);indices.push(index);}next[tab]=next[tab].filter(r=>!remove[tab].has(r.id));counts[tab]=indices.length;for(const range of groups(indices))requests.push({deleteDimension:{range:{...range,sheetId:snapshot.sheetIds[tab],dimension:'ROWS'}}});}
 validateCoreState(next);const logRows=[];for(const [i,row]of logs.entries()){if(!row)continue;if(typeof row.timestamp!=='string'||Number.isNaN(Date.parse(row.timestamp)))throw new DomainError('SCHEMA_REPAIR_REQUIRED',409);if(Date.parse(row.timestamp)<=now-90*day)logRows.push(logStart+i);}
 counts.ActivityLogs=logRows.length;for(const range of groups(logRows))requests.push({deleteDimension:{range:{...range,sheetId:snapshot.sheetIds.ActivityLogs,dimension:'ROWS'}}});return {requests,counts,nextState:next,removedLogs:logRows.length};
}
export async function maintainWorkspace(context,input,{now=Date.now(),pageSize=2000}={}){
 if(!input||Object.keys(input).some(k=>!['operationId','expectedVersion'].includes(k))||!validateUuid(input.operationId)||input.expectedVersion!==1)throw new DomainError('VALIDATION',400);
 const lane='workspace:'+context.binding,hash=requestHash({kind:'maintenance',...input}),claim=await claimWorkspace(context.control,context.binding,input.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);if(claim.status==='terminal')return {status:claim.result.httpStatus,replayed:true};if(claim.status!=='claimed')return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};
 let submitted=false;
 try{
  const p=(await context.vault.sql`SELECT * FROM pw_control.bindings WHERE binding=${context.binding} AND stage='ready'`)[0];if(!p||p.lifecycle_operation)throw new DomainError('ACCOUNT_CLOSING',423);if(p.manual_paused)throw new DomainError('MANUAL_EDIT_PAUSED',409);
  const first=await context.repository.read(),start=Math.max(1,Number(p.log_cursor??1));
  const query=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});query.append('ranges','ActivityLogs!A1:ZZ1');query.append('ranges',`ActivityLogs!A${start+1}:ZZ${start+pageSize}`);
  const readLogs=()=>context.google.request('sheets',`spreadsheets/${p.sheet}/values:batchGet?${query}`),logsA=await readLogs(),second=await context.repository.read(),logsB=await readLogs();
  if(requestHash(first.state)!==requestHash(second.state)||requestHash(logsA.valueRanges)!==requestHash(logsB.valueRanges))throw new DomainError('MANUAL_EDIT_CONFLICT',409);
  const mapping=mapHeaders('ActivityLogs',logsB.valueRanges[0].values?.[0]??[]),physical=logsB.valueRanges[1].values??[],logs=physical.map(row=>row.some(v=>v!==''&&v!==null)?parseRow(mapping,row):null),plan=planRetention(second,logs,now,{logStart:start});
  const nextCursor=physical.length<pageSize?1:Math.max(1,start+physical.length-plan.removedLogs),timestamp=new Date(now).toISOString();
  if(plan.requests.length){
   const marker={id:randomUUID(),operation_id:input.operationId,entity_type:'Workspace',entity_id:p.workspace,action:'migrate',timestamp,resulting_version:null,payload_hash:hash},logMap=second.mapping.ActivityLogs;
   plan.requests.push({appendCells:{sheetId:second.sheetIds.ActivityLogs,rows:[{values:Array.from({length:logMap.size},(_,index)=>{const key=[...logMap].find(([,column])=>column===index)?.[0];return literalCell(key&&Object.hasOwn(marker,key)?marker[key]:null);})}],fields:'userEnteredValue'}});
   for(const [key,value]of Object.entries({updated_at:timestamp,last_operation_id:input.operationId}))plan.requests.push({updateCells:{start:{sheetId:second.sheetIds._System,rowIndex:1,columnIndex:second.mapping._System.get(key)},rows:[{values:[literalCell(value)]}],fields:'userEnteredValue'}});
   if(Buffer.byteLength(JSON.stringify(plan.requests))>1800000)throw new DomainError('MUTATION_TOO_LARGE',413);
   await context.control.submitted(lane,input.operationId,claim.capability);submitted=true;await context.google.request('sheets',`spreadsheets/${p.sheet}:batchUpdate`,{method:'POST',body:{requests:plan.requests}});
  }
  await context.vault.sql`UPDATE pw_control.bindings SET log_cursor=${nextCursor} WHERE binding=${context.binding}`;await context.control.finishKnownTerminal(lane,input.operationId,claim.capability);return {status:200,counts:plan.counts,nextLogCursor:nextCursor,moreDeletedRows:coreTables.some(tab=>plan.nextState[tab].some(r=>r.deleted_at&&Date.parse(r.deleted_at)<=now-30*day))};
 }catch(error){if(!submitted||error instanceof DomainError||error.outcomeKnown){await context.control.finishKnownTerminal(lane,input.operationId,claim.capability,{httpStatus:error.status??error.httpStatus??503});throw error;}return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};}
}
