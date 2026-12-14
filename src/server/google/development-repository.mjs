// Server repository / explicit authorized CLI tests only. This repository never returns credentials to its caller.
import { setTimeout as delay } from 'node:timers/promises';
import { currentCredential } from '../control/credential-service.mjs';
import { NeonControlStore } from '../control/neon-store.mjs';
import { refreshGoogleToken } from './token-refresh.mjs';
export class GoogleDependencyError extends Error {
  constructor(status,method,reason){super('GOOGLE_HTTP_'+status);this.httpStatus=status;this.outcomeKnown=method==='GET'||[400,401,403,404,409,412,413,422,429].includes(status);const codes={storageQuotaExceeded:'DRIVE_STORAGE_FULL',quotaExceeded:'RATE_LIMITED',dailyLimitExceeded:'RATE_LIMITED',userRateLimitExceeded:'RATE_LIMITED',rateLimitExceeded:'RATE_LIMITED',accessNotConfigured:'API_DISABLED',SERVICE_DISABLED:'API_DISABLED',domainPolicy:'GOOGLE_ADMIN_BLOCKED',ORG_RESTRICTION_VIOLATION:'GOOGLE_ADMIN_BLOCKED'};this.appCode=Object.hasOwn(codes,reason)?codes[reason]:status===401?'RECONNECT_REQUIRED':status===429?'RATE_LIMITED':status===403?'PERMISSION_REQUIRED':status===404?'FILE_UNAVAILABLE':'DEPENDENCY_UNAVAILABLE';}
}
export class DevelopmentGoogleRepository {
  constructor(vault,binding) { this.vault=vault;this.binding=binding;this.counts={reads:0,writes:0,requestBytes:0,responseBytes:0}; }
  async request(service,path,{method='GET',body,rawBody,contentType='application/json',ifMatch,responseType='json',withEtag=false,readAttempt=0}={}) {
    const roots={tasks:'https://tasks.googleapis.com/tasks/v1/',driveMetadata:'https://www.googleapis.com/drive/v2/',drive:'https://www.googleapis.com/drive/v3/',sheets:'https://sheets.googleapis.com/v4/',driveUpload:'https://www.googleapis.com/upload/drive/v3/',calendar:'https://www.googleapis.com/calendar/v3/'};
    if (!roots[service] || path.startsWith('/') || path.includes('://') || path.includes('..')) throw Error('INVALID_GOOGLE_PATH');
    let credential=await this.vault.credential(this.binding);
    if(service==='tasks'&&!/^(?:users\/@me\/lists(?:\/[A-Za-z0-9_@.=%-]+)?|lists\/[A-Za-z0-9_@.=%-]+\/tasks(?:\/[A-Za-z0-9_@.=%-]+)?)(?:\?.*)?$/.test(path))throw Error('INVALID_GOOGLE_PATH');
    const requiredScope=service==='tasks'?'https://www.googleapis.com/auth/tasks':service==='calendar'&&path.startsWith('users/me/calendarList')?'https://www.googleapis.com/auth/calendar.calendarlist.readonly':service==='calendar'&&method==='GET'&&credential?.value.scope?.split(' ').includes('https://www.googleapis.com/auth/calendar.events.readonly')?'https://www.googleapis.com/auth/calendar.events.readonly':service==='calendar'?'https://www.googleapis.com/auth/calendar.events.owned':'https://www.googleapis.com/auth/drive.file';
    const granted=credential?.value.scope?.split(' ')??[],metadataPath=path.split('?')[0],metadataQuery=new URLSearchParams(path.split('?')[1]??'');const metadataRead=(service==='drive'||service==='driveMetadata')&&method==='GET'&&responseType==='json'&&/^files(?:\/[A-Za-z0-9_-]+)?$/.test(metadataPath)&&metadataPath!=='files/generateIds'&&!metadataQuery.getAll('alt').includes('media')&&granted.some(scope=>['https://www.googleapis.com/auth/drive.metadata.readonly','https://www.googleapis.com/auth/drive.metadata'].includes(scope));
    const metadataWrite=service==='drive'&&method==='PATCH'&&responseType==='json'&&/^files\/[A-Za-z0-9_-]+$/.test(metadataPath)&&!rawBody&&body&&Object.keys(body).length===1&&(typeof body.name==='string'||body.trashed===true)&&granted.includes('https://www.googleapis.com/auth/drive.metadata');
    const v2Write=service==='driveMetadata'&&method==='PATCH'&&granted.includes('https://www.googleapis.com/auth/drive.metadata');
    if(service==='driveMetadata'&&(!/^files\/[A-Za-z0-9_-]+$/.test(metadataPath)||responseType!=='json'||metadataQuery.has('alt')||rawBody||!['GET','PATCH'].includes(method)||method==='PATCH'&&(!ifMatch||!body||Object.keys(body).length!==1||!(typeof body.title==='string'||body.labels?.trashed===true&&Object.keys(body.labels).length===1))))throw Error('DRIVE_SCOPE_REQUIRED');
    if(!metadataRead&&!metadataWrite&&!v2Write&&!credential?.value.scope?.split(' ').includes(requiredScope))throw Error(service==='tasks'?'TASKS_NOT_CONNECTED':service==='calendar'?'CALENDAR_NOT_CONNECTED':'DRIVE_SCOPE_REQUIRED');
    if (credential.value.expires_at<=Date.now()+30000){
      if(!this.vault.sql)throw Error('REFRESH_REQUIRED');
      credential=(await currentCredential(this.vault,new NeonControlStore(process.env.CONTROL_DATABASE_URL),this.binding,refreshGoogleToken)).credential;
    }
    this.counts[method==='GET'?'reads':'writes']++;
    const encoded=rawBody??(body?JSON.stringify(body):undefined);this.counts.requestBytes+=Buffer.byteLength(encoded??'');
    const response=await fetch(roots[service]+path,{method,headers:{Authorization:'Bearer '+credential.value.access_token,'Content-Type':contentType,...(ifMatch?{'If-Match':ifMatch}:{})},...(encoded?{body:encoded}:{}),signal:AbortSignal.timeout(30000)});
    if(!response.ok){
      let reason;try{const reader=response.body?.getReader(),chunks=[];let length=0;if(reader)while(true){const item=await reader.read();if(item.done)break;length+=item.value.byteLength;if(length>16384){await reader.cancel();break;}chunks.push(Buffer.from(item.value));}if(length<=16384){const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));reason=value.error?.errors?.[0]?.reason??value.error?.details?.find(detail=>typeof detail.reason==='string')?.reason;}}catch{}
      const error=new GoogleDependencyError(response.status,method,reason);
      if(method==='GET'&&[429,502,503,504].includes(response.status)&&readAttempt<2){await delay((100+Math.floor(Math.random()*100))*(readAttempt+1));return this.request(service,path,{method,body,rawBody,contentType,ifMatch,responseType,withEtag,readAttempt:readAttempt+1});}
      throw error;
    }
    if(response.status===204)return null;
    if(responseType==='bytes'){const bytes=Buffer.from(await response.arrayBuffer());this.counts.responseBytes+=bytes.length;return bytes;}
    const text=await response.text();this.counts.responseBytes+=Buffer.byteLength(text);const data=JSON.parse(text);return withEtag?{data,etag:response.headers.get('etag')}:data;
  }
  async listMarked(extra) {
    const files=[];const seen=new Set();let token;
    do {
      const query=new URLSearchParams({q:`trashed=false and appProperties has { key='pw_app' and value='personal-workspace' } and ${extra}`,fields:'files(id,mimeType,appProperties),nextPageToken',pageSize:'100',...(token?{pageToken:token}:{})});
      const page=await this.request('drive','files?'+query);files.push(...page.files);token=page.nextPageToken;if(token&&seen.has(token))throw Error('DISCOVERY_PAGINATION_INVALID');if(token)seen.add(token);
    }while(token);
    return files;
  }
  discover(operation) {
    if(!/^[0-9a-f-]{36}$/i.test(operation))throw Error('INVALID_OPERATION');
    return this.listMarked(`appProperties has { key='pw_operation' and value='${operation}' }`);
  }
  discoverEnvironment(environment='local'){
    if(!['local','test','production'].includes(environment))throw Error('INVALID_ENVIRONMENT');
    return this.listMarked(`appProperties has { key='pw_env' and value='${environment}' }`);
  }
  create(role,operation,workspace,parent) {
    return this.request('drive','files?fields=id,mimeType',{method:'POST',body:{name:role==='database'?'Personal Workspace — synthetic development':role==='workspace-folder'?'Personal Workspace Dev':'Files',mimeType:role==='database'?'application/vnd.google-apps.spreadsheet':'application/vnd.google-apps.folder',...(parent?{parents:[parent]}:{}),appProperties:{pw_app:'personal-workspace',pw_role:role,pw_operation:operation,pw_workspace:workspace,pw_env:'local'}}});
  }
}
