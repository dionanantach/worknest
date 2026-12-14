import {createHash,randomUUID} from 'node:crypto';
import {DomainError} from '../workspace/domain.mjs';
import {validateUuid} from '../schema.ts';
import {DevelopmentGoogleRepository} from '../google/development-repository.mjs';
import {driveMetadataScope,driveManageScope} from '../auth/scopes.mjs';
export const attachmentScopes='openid email profile '+driveMetadataScope;
export function driveIdentity(owner,claims){if(typeof claims?.sub!=='string'||!claims.sub||claims.iss!=='https://accounts.google.com')throw Error('IDENTITY_REJECTED');const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');return {source:hash([claims.iss,claims.sub]),credential:hash(['drive-source',owner,claims.iss,claims.sub])};}
export async function completeDriveAttachment(store,pending,claims,tokens,session){
 if(!session||store.hash(session)!==pending.ownerSessionHash||await store.authorize(session)!==pending.ownerBinding)throw Error('DRIVE_SESSION_CHANGED');
 if(!(tokens.scope??'').split(' ').includes(driveMetadataScope))throw Error('DRIVE_PERMISSION_REQUIRED');
 const identity=driveIdentity(pending.ownerBinding,claims);
 if(pending.expectedSource&&identity.source!==pending.expectedSource)throw Error('DRIVE_ACCOUNT_MISMATCH');
 if(pending.driveManage&&!(tokens.scope??'').split(' ').includes(driveManageScope))throw Error('DRIVE_PERMISSION_REQUIRED');
 if(identity.source===pending.ownerBinding)throw Error('DRIVE_USE_WORKSPACE_ACCOUNT');
 for(let attempt=0;attempt<3;attempt++){const prior=await store.credential(identity.credential),revision=prior?.revision??Number((await store.sql`SELECT revision FROM pw_control.credentials WHERE binding=${identity.credential}`)[0]?.revision??0);
 const value={access_token:tokens.access_token,refresh_token:tokens.refresh_token??prior?.value.refresh_token,expires_at:Date.now()+Number(tokens.expires_in??0)*1000,scope:tokens.scope,profile_email:typeof claims.email==='string'?claims.email:'Akun Drive tambahan'};
 try{const result=await store.sql`SELECT pw_control.connect_drive_source(${pending.ownerBinding},${pending.ownerSessionHash},${identity.source},${identity.credential},${store.seal(identity.credential,value)},${revision}::bigint,${pending.issuedAt}::bigint,${randomUUID()}::uuid) AS result`;return result[0].result;}catch(error){if(!String(error.message).includes('DRIVE_CONNECTION_CONFLICT')||attempt===2)throw error;}
 }
}
export class MetadataDriveRepository{
 constructor(repository){this.repository=repository;this.counts=repository.counts;}
 request(service,path,options={}){const url=new URL(path,'https://metadata.invalid/');if(service!=='drive'||(options.method??'GET')!=='GET'||(options.responseType??'json')!=='json'||!/^files(?:\/[A-Za-z0-9_-]+)?$/.test(url.pathname.slice(1))||url.pathname==='/files/generateIds'||url.searchParams.getAll('alt').includes('media')||options.body||options.rawBody)throw new DomainError('DRIVE_METADATA_ONLY',403);return this.repository.request(service,path,options);}
}
export async function driveSourceContext(context,id,{write=false}={}){
 if(!id||id==='workspace')return context;
 if(!validateUuid(id))throw new DomainError('VALIDATION',400);
 const row=(await context.vault.sql`SELECT credential_binding FROM pw_control.drive_connections WHERE owner_binding=${context.binding} AND id=${id}::uuid AND active`)[0];if(!row)throw new DomainError('DRIVE_SOURCE_NOT_FOUND',404);
 return {...context,binding:row.credential_binding,google:write?new DevelopmentGoogleRepository(context.vault,row.credential_binding):new MetadataDriveRepository(new DevelopmentGoogleRepository(context.vault,row.credential_binding)),pointer:{...context.pointer,attachments:null},sourceId:id};
}
export async function listDriveAccounts(context){
 const [owner,rows]=await Promise.all([context.vault.credential(context.binding),context.vault.sql`SELECT d.id,d.version,d.credential_binding FROM pw_control.drive_connections d JOIN pw_control.credentials c ON c.binding=d.credential_binding WHERE d.owner_binding=${context.binding} AND d.active ORDER BY d.created_at LIMIT 5`]);
 const credentials=await Promise.all(rows.map(row=>context.vault.credential(row.credential_binding)));
 return [{id:'workspace',label:owner?.value.profile_email??'Akun workspace',workspace:true,version:0},...rows.map((row,index)=>({id:row.id,label:credentials[index]?.value.profile_email??`Drive tambahan ${index+1} · perlu dihubungkan ulang`,workspace:false,version:Number(row.version),connected:!!credentials[index]}))];
}
