import {DomainError} from '../workspace/domain.mjs';
import {externalId,tasksEtag} from './model.mjs';
export class GoogleTasksRepository{
 constructor(google){this.google=google;}
 async lists(){const lists=[],seen=new Set();let token;do{const q=new URLSearchParams({maxResults:'100',fields:'items(id,title),nextPageToken',...(token?{pageToken:token}:{})}),page=await this.google.request('tasks','users/@me/lists?'+q);lists.push(...(page.items??[]));token=page.nextPageToken;if(lists.length>1000||token&&seen.has(token))throw new DomainError('TASKS_LIST_CAPACITY',409);if(token)seen.add(token);}while(token);return lists.map(row=>({id:externalId(row.id),title:String(row.title??'Google Tasks')}));}
 /** @param {string} list @param {string|null} pageToken */
 async tasks(list,pageToken=null){if(pageToken!==null&&(typeof pageToken!=='string'||!pageToken||pageToken.length>4096))throw new DomainError('VALIDATION',400);const q=new URLSearchParams({maxResults:'100',showCompleted:'true',showHidden:'true',showDeleted:'false',showAssigned:'false',fields:'items(id,title,notes,due,status,completed,etag,parent,assignmentInfo,deleted),nextPageToken',...(pageToken?{pageToken}:{})});const page=await this.google.request('tasks',`lists/${encodeURIComponent(externalId(list))}/tasks?${q}`);if((page.items??[]).length>100||page.nextPageToken===pageToken&&pageToken)throw new DomainError('PAGINATION_INVALID',503);return page;}
 list(id){return this.google.request('tasks','users/@me/lists/'+encodeURIComponent(externalId(id))+'?fields=id,title');}
 get(list,id){return this.google.request('tasks',`lists/${encodeURIComponent(externalId(list))}/tasks/${encodeURIComponent(externalId(id))}`);}
 create(list,body){return this.google.request('tasks',`lists/${encodeURIComponent(externalId(list))}/tasks`,{method:'POST',body});}
 patch(list,id,body,etag){return this.google.request('tasks',`lists/${encodeURIComponent(externalId(list))}/tasks/${encodeURIComponent(externalId(id))}`,{method:'PATCH',body,ifMatch:tasksEtag(etag)});}
}
