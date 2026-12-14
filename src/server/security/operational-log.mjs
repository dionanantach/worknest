import { mkdirSync,appendFileSync,chmodSync,readdirSync,existsSync,lstatSync,unlinkSync,writeFileSync,readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const events=new Set(['oauth_exchange_failure','oauth_callback_failure','calendar_consent_result']);
const codes=new Set(['none','invalid_grant','invalid_client','invalid_request','owned_granted','owned_not_granted','OIDC_EXCHANGE_FAILURE','OAUTH_RESPONSE_BODY_ERROR','OAUTH_INVALID_RESPONSE','OAUTH_INVALID_REQUEST','OAUTH_RESPONSE_IS_NOT_CONFORM','OAUTH_HTTP_REQUEST_FORBIDDEN','OAUTH_REQUEST_PROTOCOL_FORBIDDEN','OAUTH_JWT_TIMESTAMP_CHECK_FAILED','OAUTH_JWT_CLAIM_COMPARISON_FAILED','OAUTH_KEY_SELECTION_FAILED','OAUTH_REJECTED','OAUTH_STATE_MISSING_OR_EXPIRED','CALLBACK_ORIGIN_MISMATCH','IDENTITY_REJECTED','ACCOUNT_MISMATCH','FORBIDDEN','INTEGRATION_NOT_CONFIGURED','OIDC_VALIDATION_OR_DEPENDENCY_FAILURE']);
export function operationalLog(event,...values){
 const record={at:new Date().toISOString(),event:events.has(event)?event:'REDACTED_EVENT',codes:values.map(value=>codes.has(value)?value:'REDACTED')};
 const text=JSON.stringify(record);if(process.env.APP_ENV==='local')try{const dir=resolve('.local-control/logs');mkdirSync(dir,{recursive:true,mode:0o700});const file=resolve(dir,record.at.slice(0,10)+'.jsonl');appendFileSync(file,text+'\n',{mode:0o600});chmodSync(file,0o600);}catch{}
 if(record.event.endsWith('failure'))console.warn(text);else console.info(text);
}
export function pruneOperationalLogs({now=Date.now()}={}){
 let privateLogs=0,frameworkLogs=0;const local=resolve('.local-control/logs');if(existsSync(local))for(const name of readdirSync(local)){
  if(!/^\d{4}-\d{2}-\d{2}\.jsonl$/.test(name))continue;const path=resolve(local,name),stat=lstatSync(path);if(!stat.isFile()||stat.isSymbolicLink())continue;if(Date.parse(name.slice(0,10)+'T00:00:00Z')<=now-14*86400000){unlinkSync(path);privateLogs++;}
 }
 // Next's generated development log may be a continuously open file. Truncate daily,
 // retaining its inode so the running process does not keep an unlinked private log.
 const next=resolve('.next/dev/logs'),stateFile=resolve('.local-control/log-rotation.json'),today=new Date(now).toISOString().slice(0,10);let state={};try{state=JSON.parse(readFileSync(stateFile,'utf8'));}catch{}
 if(existsSync(next))for(const name of readdirSync(next)){if(!name.endsWith('.log'))continue;const path=resolve(next,name),stat=lstatSync(path);if(!stat.isFile()||stat.isSymbolicLink())continue;if(state[name]!==today&&(stat.birthtimeMs<now-86400000||state[name])){writeFileSync(path,'');frameworkLogs++;}state[name]=today;}
 mkdirSync(resolve('.local-control'),{recursive:true,mode:0o700});writeFileSync(stateFile,JSON.stringify(state),{mode:0o600});return {privateLogs,frameworkLogs};
}
