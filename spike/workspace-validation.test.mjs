import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headers } from '../src/server/schema.ts';
import { inspectWorkspace } from '../src/server/google/provision.mjs';
import { DevelopmentGoogleRepository,GoogleDependencyError } from '../src/server/google/development-repository.mjs';
const pointer={sheet:'synthetic',workspace:'synthetic-workspace',environment:'local'},binding='synthetic-binding';
function transport({trashed=false,version=1,owner=binding,workspace=pointer.workspace,status}={}){
 let writes=0;
 return {get writes(){return writes;},async request(service,path,options={}){
  if(options.method&&options.method!=='GET')writes++;
  if(status)throw new GoogleDependencyError(status,'GET');
  if(service==='drive')return {trashed,mimeType:'application/vnd.google-apps.spreadsheet',appProperties:{pw_workspace:workspace,pw_role:'database',pw_env:'local'}};
  assert.ok(path.includes('UNFORMATTED_VALUE'));
  return {valueRanges:Object.entries(headers).map(([title,cols])=>({values:title==='_System'?[cols,[pointer.workspace,version,'personal-workspace','local','date','date',owner,'ready',null,'operation']]:[cols]}))};
 }};
}
test('actual workspace inspector accepts provenance and rejects future schema/trash/missing/permission/binding without writes',async()=>{
 await inspectWorkspace(transport(),pointer,binding);
 for(const changes of [{trashed:true},{version:2},{owner:'wrong'},{workspace:'wrong'},{status:404},{status:403}]){const g=transport(changes);await assert.rejects(()=>inspectWorkspace(g,pointer,binding));assert.equal(g.writes,0);}
});
test('actual discovery repository walks all pages, preserves multiple candidates and rejects repeated page token',async()=>{
 const repo=new DevelopmentGoogleRepository(null,'synthetic');let n=0;
 repo.request=async()=>++n===1?{files:[{id:'first'}],nextPageToken:'page2'}:{files:[{id:'second'}]};
 assert.equal((await repo.discover('00000000-0000-4000-8000-000000000000')).length,2);assert.equal(n,2);
 repo.request=async()=>({files:[],nextPageToken:'loop'});
 await assert.rejects(()=>repo.discover('00000000-0000-4000-8000-000000000000'),/DISCOVERY_PAGINATION_INVALID/);
});
