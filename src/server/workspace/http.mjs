import 'server-only';
import { rateLimit } from '../control/rate-limit.mjs';
import { timingSafeEqual } from 'node:crypto';
import { vault,checkHost,checkOrigin,sessionCookie } from '../auth/development.mjs';
import { NeonControlStore } from '../control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../google/development-repository.mjs';
import { SheetsWorkspaceRepository } from './sheets.mjs';
import { DomainError } from './domain.mjs';
export async function workspaceContext(request,{write=false}={}){
 if(write)checkOrigin(request);else checkHost(request);
 const store=vault(),id=request.cookies.get(sessionCookie)?.value;
 try{
  const binding=id?await store.authorize(id):null;if(!binding)throw new DomainError('SESSION_EXPIRED',401);
  if(!('sql' in store))throw new DomainError('INTEGRATION_NOT_CONFIGURED',503);
  if(write){const expected=Buffer.from(store.hash(id+':workspace')),given=Buffer.from(request.headers.get('x-csrf-token')??'');if(expected.length!==given.length||!timingSafeEqual(expected,given))throw new DomainError('FORBIDDEN',403);}
  const pointer=(await store.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding} AND stage='ready'`)[0];if(!pointer)throw new DomainError('WORKSPACE_NOT_READY',409);
  if(write&&request.headers.get('x-workspace-key')!==pointer.workspace)throw new DomainError('ACCOUNT_CONTEXT_CHANGED',409);
  await rateLimit(store,binding+':'+(write?'write':'read'),{limit:write?120:240});
  // Local origin has one trusted network peer. Never trust caller-supplied X-Forwarded-For.
  await rateLimit(store,'local-loopback:'+new URL(request.url).host,{limit:3000});
  const google=new DevelopmentGoogleRepository(store,binding),repository=new SheetsWorkspaceRepository(google,pointer,binding);
  return {vault:store,control:new NeonControlStore(process.env.CONTROL_DATABASE_URL),binding,pointer,repository,google,sessionHash:store.hash(id),csrf:store.hash(id+':workspace')};
 }catch(error){store.close();throw error;}
}
export async function readJson(request,maxBytes=65536){
 if(!request.headers.get('content-type')?.startsWith('application/json'))throw new DomainError('VALIDATION',400);
 if(Number(request.headers.get('content-length')??0)>maxBytes)throw new DomainError('PAYLOAD_TOO_LARGE',413);
 const reader=request.body?.getReader();if(!reader)throw new DomainError('VALIDATION',400);let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw new DomainError('PAYLOAD_TOO_LARGE',413);}chunks.push(Buffer.from(value));}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
 catch(error){if(error instanceof DomainError)throw error;throw new DomainError('VALIDATION',400);}
}
export function safeError(error){
 if(error instanceof DomainError)return {status:error.status,body:{code:error.code,details:error.details}};
 if(error?.appCode)return {status:[401,403,404,429].includes(error.httpStatus)?error.httpStatus:503,body:{code:error.appCode}};
 if([401,403,404,429].includes(error?.httpStatus))return {status:error.httpStatus,body:{code:error.httpStatus===401?'RECONNECT_REQUIRED':error.httpStatus===429?'RATE_LIMITED':'FILE_UNAVAILABLE'}};
 const code=error?.message==='FORBIDDEN'?'FORBIDDEN':error?.message==='SCHEMA_REPAIR_REQUIRED'?'SCHEMA_REPAIR_REQUIRED':error?.message==='RECONNECT_REQUIRED'?'RECONNECT_REQUIRED':'DEPENDENCY_UNAVAILABLE';
 return {status:code==='FORBIDDEN'?403:code==='RECONNECT_REQUIRED'?401:503,body:{code}};
}
export const privateHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
export function measuredHeaders(context,metrics={}){
 const counts=context.google.counts;
 return {...privateHeaders,'X-PW-Google-Reads':String(counts.reads),'X-PW-Google-Writes':String(counts.writes),'X-PW-Google-Response-Bytes':String(counts.responseBytes),'X-PW-Google-Request-Bytes':String(counts.requestBytes),'X-PW-Queue-Wait-Ms':String(Math.round(metrics.queueWaitMs??0)),'X-PW-Admission-Ms':String(Math.round(metrics.admissionMs??0))};
}
export async function readFormData(request,maxBytes=3*1024*1024+65536){
 if(!request.headers.get('content-type')?.startsWith('multipart/form-data'))throw new DomainError('VALIDATION',400);
 if(Number(request.headers.get('content-length')??0)>maxBytes)throw new DomainError('UPLOAD_TOO_LARGE',413);
 const reader=request.body?.getReader();if(!reader)throw new DomainError('VALIDATION',400);const chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw new DomainError('UPLOAD_TOO_LARGE',413);}chunks.push(Buffer.from(value));}return await new Response(Buffer.concat(chunks),{headers:{'Content-Type':request.headers.get('content-type')}}).formData();}
 catch(error){if(error instanceof DomainError)throw error;throw new DomainError('VALIDATION',400);}
}
