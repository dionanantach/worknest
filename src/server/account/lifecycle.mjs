import { expireRevocationEnvelopes } from '../control/retention.mjs';
import { randomBytes,randomUUID,timingSafeEqual } from 'node:crypto';
import { scrubLocalControlBackup } from './local-backup.mjs';
import { headers,validateUuid } from '../schema.ts';
import { DomainError } from '../workspace/domain.mjs';
import { claimWorkspace,requestHash,derivedOperation } from '../workspace/service.mjs';
import { currentCredential } from '../control/credential-service.mjs';
import { refreshGoogleToken } from '../google/token-refresh.mjs';
export const receiptCookie='__Host-pw_receipt';
const modes=['disconnect','delete_keep','delete_trash'];
const inactive=['done','partial_done','manual_required'];
export async function freshAuthentication(context,now=Date.now()){
 if(!context.sessionHash)throw new DomainError('REAUTH_REQUIRED',401);
 const row=(await context.vault.sql`SELECT authenticated_at FROM pw_control.sessions WHERE hash=${context.sessionHash} AND binding=${context.binding}`)[0];
 const time=Number(row?.authenticated_at??0);if(!time||time>now||now-time>600000)throw new DomainError('REAUTH_REQUIRED',401);return time;
}
function sign(context,payload){const encoded=Buffer.from(JSON.stringify(payload)).toString('base64url');return encoded+'.'+context.vault.hash('lifecycle-preview:'+context.sessionHash+':'+encoded);}
function verify(context,token){
 if(typeof token!=='string'||token.length>2048)throw new DomainError('CONFIRMATION_REQUIRED',400);
 const [encoded,signature]=token.split('.'),expected=context.vault.hash('lifecycle-preview:'+context.sessionHash+':'+encoded);if(!signature||signature.length!==expected.length||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))throw new DomainError('CONFIRMATION_REQUIRED',400);
 let payload;try{payload=JSON.parse(Buffer.from(encoded,'base64url').toString());}catch{throw new DomainError('CONFIRMATION_REQUIRED',400);}
 if(payload.binding!==context.binding||payload.workspace!==context.pointer.workspace||payload.expires<Date.now()||!modes.includes(payload.mode)||!validateUuid(payload.operationId))throw new DomainError('CONFIRMATION_EXPIRED',409);return payload;
}
export async function previewLifecycle(context,input){
 await freshAuthentication(context);if(!input||Object.keys(input).some(k=>!['mode','operationId','expectedVersion'].includes(k))||!modes.includes(input.mode)||!validateUuid(input.operationId)||input.expectedVersion!==1)throw new DomainError('VALIDATION',400);
 let unknownTabCount=0,canClean=true,cleanupCode=null;
 if(input.mode!=='disconnect')try{const meta=await context.google.request('sheets',`spreadsheets/${context.pointer.sheet}?fields=sheets(properties(sheetId,title))`);unknownTabCount=meta.sheets.filter(s=>!Object.hasOwn(headers,s.properties.title)).length;await verifyDatabase(context);}catch(error){canClean=false;cleanupCode=[401,403,404].includes(error.httpStatus)?'DRIVE_ACCESS_UNAVAILABLE':'DATABASE_NOT_VERIFIED';}
 const receipt=randomBytes(32).toString('base64url'),payload={binding:context.binding,workspace:context.pointer.workspace,mode:input.mode,operationId:input.operationId,unknownTabCount,expires:Date.now()+600000,receiptHash:context.vault.hash(receipt)};
 return {confirmation:sign(context,payload),receipt,unknownTabCount,canClean,cleanupCode,reauthAgeSeconds:Math.floor((Date.now()-await freshAuthentication(context))/1000)};
}
async function verifyDatabase(context){
 const file=await context.google.request('drive',`files/${context.pointer.sheet}?fields=id,mimeType,trashed,ownedByMe,shared,appProperties`),p=file.appProperties;
 if(file.trashed||!file.ownedByMe||file.mimeType!=='application/vnd.google-apps.spreadsheet'||p?.pw_app!=='personal-workspace'||p?.pw_role!=='database'||p?.pw_workspace!==context.pointer.workspace||p?.pw_env!==context.pointer.environment)throw new DomainError('DATABASE_NOT_VERIFIED',409);
 return file;
}
const markerClear={pw_app:null,pw_role:null,pw_workspace:null,pw_env:null,pw_operation:null};
async function cleanupDatabase(context,mode,expectedUnknown,tracking){
 const request=async(...args)=>{tracking.method=args[2]?.method??'GET';const result=await context.google.request(...args);tracking.method='GET';return result;};
 await verifyDatabase(context);
 const metadata=await request('sheets',`spreadsheets/${context.pointer.sheet}?fields=sheets(properties(sheetId,title))`),unknown=metadata.sheets.filter(s=>!Object.hasOwn(headers,s.properties.title));
 if(unknown.length!==expectedUnknown)throw new DomainError('CONFIRMATION_CHANGED',409);
 const managed=metadata.sheets.filter(s=>Object.hasOwn(headers,s.properties.title));if(managed.length!==Object.keys(headers).length)throw new DomainError('SCHEMA_REPAIR_REQUIRED',409);
 // Exactly app-managed tabs; includes owner binding, settings, logs and unknown columns in these tabs.
 await request('sheets',`spreadsheets/${context.pointer.sheet}:batchUpdate`,{method:'POST',body:{requests:managed.map(s=>({updateCells:{range:{sheetId:s.properties.sheetId},fields:'userEnteredValue'}}))}});
 const query=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});for(const s of managed)query.append('ranges',`'${s.properties.title.replaceAll("'","''")}'`);
 const readback=await request('sheets',`spreadsheets/${context.pointer.sheet}/values:batchGet?${query}`);if(readback.valueRanges.some(r=>r.values?.some(row=>row.some(v=>v!==''&&v!==null))))throw new DomainError('CLEANUP_NOT_VERIFIED',503);
 await request('drive',`files/${context.pointer.sheet}?fields=id,trashed,appProperties`,{method:'PATCH',body:{appProperties:markerClear,...(mode==='delete_trash'?{trashed:true}:{})}});
 const file=await request('drive',`files/${context.pointer.sheet}?fields=id,trashed,appProperties`);if(Object.keys(markerClear).some(k=>file.appProperties?.[k])||!!file.trashed!==(mode==='delete_trash'))throw new DomainError('CLEANUP_NOT_VERIFIED',503);
 // Remove only our discovery metadata on verified app-created containers. Never enumerate/delete children.
 for(const [id,role] of [[context.pointer.folder,'workspace-folder'],[context.pointer.attachments,'attachments']]){
  const folder=await request('drive',`files/${id}?fields=id,mimeType,ownedByMe,appProperties`);if(folder.ownedByMe&&folder.mimeType==='application/vnd.google-apps.folder'&&folder.appProperties?.pw_workspace===context.pointer.workspace&&folder.appProperties?.pw_role===role&&folder.appProperties?.pw_app==='personal-workspace')await request('drive',`files/${id}?fields=id`,{method:'PATCH',body:{appProperties:markerClear}});else throw new DomainError('CONTAINER_NOT_VERIFIED',409);
 }
}
export async function startLifecycle(context,input){
 await freshAuthentication(context);
 if(!input||Object.keys(input).some(k=>!['confirmation','phrase','expectedVersion'].includes(k))||input.expectedVersion!==1)throw new DomainError('VALIDATION',400);
 const plan=verify(context,input.confirmation);if(input.phrase!==(plan.mode==='disconnect'?'PUTUSKAN GOOGLE':'HAPUS DATA APLIKASI'))throw new DomainError('CONFIRMATION_REQUIRED',400);
 const hash=requestHash({kind:'lifecycle',workspace:plan.workspace,mode:plan.mode,unknownTabCount:plan.unknownTabCount}),lane='workspace:'+context.binding,claim=await claimWorkspace(context.control,context.binding,plan.operationId,hash);
 if(claim.status==='mismatch')throw new DomainError('IDEMPOTENCY_MISMATCH',409);if(claim.status!=='claimed')return {status:202,code:'LIFECYCLE_CHECKING'};
 let refreshClaim,inserted=false;const refreshOp=derivedOperation(plan.operationId,'lifecycle-refresh-barrier');
 try{
  // Bring token current BEFORE holding its lane. No expiring credential deadlock during cleanup.
  await currentCredential(context.vault,context.control,context.binding,refreshGoogleToken);
  refreshClaim=await context.control.claim('refresh:'+context.binding,refreshOp,requestHash({kind:'lifecycle-refresh-barrier',operation:plan.operationId}));
  if(refreshClaim.status!=='claimed')throw new DomainError('REFRESH_OUTCOME_CHECKING',423);
  const setup=(await context.vault.sql`SELECT active_operation FROM pw_control.lanes WHERE binding=${'setup:'+context.binding}`)[0];if(setup?.active_operation)throw new DomainError('SETUP_CHECKING',423);
  const execution=context.vault.seal(context.binding+':lifecycle-exec:'+plan.operationId,{workspace:claim.capability,refresh:refreshClaim.capability,refreshOp});
  await context.vault.sql.transaction([
   context.vault.sql`INSERT INTO pw_control.lanes(binding) VALUES(${'identity:'+context.binding}) ON CONFLICT DO NOTHING`,
   context.vault.sql`SELECT binding FROM pw_control.lanes WHERE binding=${'identity:'+context.binding} FOR UPDATE`,
   context.vault.sql`INSERT INTO pw_control.lifecycle_operations(binding,operation,mode,request_hash,receipt_hash,phase,unknown_tab_count,encrypted_execution) VALUES(${context.binding},${plan.operationId},${plan.mode},${hash},${plan.receiptHash},'cleaning',${plan.unknownTabCount},${execution})`]);
  inserted=true;await context.vault.sql`UPDATE pw_control.bindings SET lifecycle_operation=${plan.operationId} WHERE binding=${context.binding}`;
  await context.control.submitted(lane,plan.operationId,claim.capability);
  let complete=plan.mode==='disconnect',code=null;const tracking={method:'GET'};
  try{if(plan.mode!=='disconnect'){await cleanupDatabase(context,plan.mode,plan.unknownTabCount,tracking);complete=true;}}
  catch(error){
   if(tracking.method!=='GET'&&!error.outcomeKnown&&!(error instanceof DomainError)){await context.vault.sql`UPDATE pw_control.lifecycle_operations SET phase='checking',cleanup_code='WRITE_OUTCOME_UNKNOWN',updated_at=now() WHERE binding=${context.binding} AND operation=${plan.operationId}`;return {status:202,code:'WRITE_OUTCOME_UNKNOWN'};}
   code=error instanceof DomainError?error.code:[401,403,404].includes(error.httpStatus)?'DRIVE_ACCESS_UNAVAILABLE':'CLEANUP_PARTIAL';
  }
  // Durable positive terminal boundary: control flow after this point cannot submit any Sheets/Drive write.
  await context.vault.sql`UPDATE pw_control.lifecycle_operations SET phase='cleanup_terminal',cleanup_complete=${complete},cleanup_code=${code},updated_at=now() WHERE binding=${context.binding} AND operation=${plan.operationId}`;
  if(context.afterCleanupTerminal)await context.afterCleanupTerminal();
  return await finishLocalClosure(context.vault,context.control,context.binding,plan.operationId,{upstream:context.revokeUpstream});
 }catch(error){
  if(!inserted){if(refreshClaim?.status==='claimed')await context.control.finishKnownTerminal('refresh:'+context.binding,refreshOp,refreshClaim.capability,{httpStatus:503});await context.control.finishKnownTerminal(lane,plan.operationId,claim.capability,{httpStatus:error.status??503});throw error;}
  return {status:202,code:'LIFECYCLE_CHECKING'};
 }
}
export async function finishLocalClosure(vault,control,binding,operation,{upstream}={}){
 let row=(await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE binding=${binding} AND operation=${operation}`)[0];if(!row)throw new DomainError('NOT_FOUND',404);
 if(row.phase==='cleanup_terminal'){
  const credential=await vault.credential(binding),encrypted=credential?vault.seal(binding+':revoke:'+operation,{token:credential.value.refresh_token??credential.value.access_token}):null;
  await vault.sql`SELECT pw_control.close_local_lifecycle(${binding},${operation}::uuid,${credential?.revision??null}::bigint,${encrypted})`;
 }
 row=(await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE binding=${binding} AND operation=${operation}`)[0];
 if(row.phase==='local_revoked'){
  if(!row.backup_scrubbed){await scrubLocalControlBackup(binding);await vault.sql`UPDATE pw_control.lifecycle_operations SET backup_scrubbed=true,updated_at=now() WHERE binding=${binding} AND operation=${operation} AND phase='local_revoked'`;}
  if(row.encrypted_execution){const caps=vault.open(binding+':lifecycle-exec:'+operation,row.encrypted_execution);for(const [lane,op,capability] of [['workspace:'+binding,operation,caps.workspace],['refresh:'+binding,caps.refreshOp,caps.refresh]]){
   const state=(await vault.sql`SELECT stage FROM pw_control.operations WHERE binding=${lane} AND operation=${op}`)[0];if(state&&state.stage!=='terminal')await control.finishKnownTerminal(lane,op,capability,{httpStatus:row.cleanup_complete?200:409});
  }}
  await vault.sql`SELECT pw_control.purge_local_lifecycle(${binding},${operation}::uuid)`;
 }
 return retryRevocation(vault,binding,operation,{upstream});
}
export async function retryRevocation(vault,binding,operation,{upstream=revokeGoogleGrant,now=Date.now()}={}){
 await expireRevocationEnvelopes(vault,now);
 const attempt=randomUUID(),rows=await vault.sql`UPDATE pw_control.lifecycle_operations SET phase='revoking',revoke_attempt=${attempt},revoke_attempts=revoke_attempts+1,updated_at=now() WHERE binding=${binding} AND operation=${operation} AND phase='revoke_pending' AND revoke_attempts<12 AND encrypted_revoke IS NOT NULL AND revoke_deadline>${new Date(now).toISOString()}::timestamptz RETURNING *`;
 if(!rows.length)return lifecycleResult((await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE binding=${binding} AND operation=${operation}`)[0]);
 const row=rows[0],value=vault.open(binding+':revoke:'+operation,row.encrypted_revoke);let revoked;
 // An in-flight/unknown provider revoke never overlaps a successor or a new login.
 try{revoked=await upstream(value.token);}catch{await vault.sql`UPDATE pw_control.lifecycle_operations SET phase=CASE WHEN encrypted_revoke IS NULL THEN 'revoke_unknown_expired' ELSE 'revoke_checking' END,updated_at=now() WHERE binding=${binding} AND operation=${operation} AND revoke_attempt=${attempt} AND phase IN ('revoking','revoke_unknown_expired')`;return lifecycleResult((await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE binding=${binding} AND operation=${operation}`)[0]);}
 if(revoked){await vault.sql`UPDATE pw_control.lifecycle_operations SET provider_revoked=true,encrypted_revoke=NULL,phase=CASE WHEN cleanup_complete THEN 'done' ELSE 'partial_done' END,updated_at=now() WHERE binding=${binding} AND operation=${operation} AND revoke_attempt=${attempt} AND phase IN ('revoking','revoke_checking','revoke_unknown_expired')`;}
 else{await vault.sql`UPDATE pw_control.lifecycle_operations SET phase=CASE WHEN revoke_deadline<=now() OR revoke_attempts>=12 THEN 'manual_required' ELSE 'revoke_pending' END,encrypted_revoke=CASE WHEN revoke_deadline<=now() OR revoke_attempts>=12 THEN NULL ELSE encrypted_revoke END,updated_at=now() WHERE binding=${binding} AND operation=${operation} AND revoke_attempt=${attempt} AND phase IN ('revoking','revoke_unknown_expired')`;}
 return lifecycleResult((await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE binding=${binding} AND operation=${operation}`)[0]);
}
export async function revokeGoogleGrant(token){const response=await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token}),signal:AbortSignal.timeout(15000)});return response.status===200;}
export function lifecycleResult(row){if(!row)throw new DomainError('NOT_FOUND',404);return {status:['cleaning','checking','cleanup_terminal','local_revoked','revoking','revoke_checking','revoke_unknown_expired'].includes(row.phase)?202:200,phase:row.phase,mode:row.mode,cleanupComplete:row.cleanup_complete,cleanupCode:row.cleanup_code??null,providerRevoked:row.provider_revoked,unknownTabCount:row.unknown_tab_count,localAccessRevoked:['revoke_pending','revoking','revoke_checking','revoke_unknown_expired',...inactive].includes(row.phase),manualGoogleAction:['manual_required','partial_done','revoke_pending','revoke_checking','revoke_unknown_expired'].includes(row.phase),retryAvailable:row.phase==='revoke_pending'&&row.revoke_attempts<12,reauthRequiredForNewAction:true};}
export async function receiptRow(vault,receipt){await expireRevocationEnvelopes(vault);if(typeof receipt!=='string'||receipt.length!==43)throw new DomainError('NOT_FOUND',404);const rows=await vault.sql`SELECT * FROM pw_control.lifecycle_operations WHERE receipt_hash=${vault.hash(receipt)} AND created_at>now()-interval '30 days'`;if(!rows.length)throw new DomainError('NOT_FOUND',404);return rows[0];}
