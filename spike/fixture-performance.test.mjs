import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { headers,mapHeaders,parseRow,buildIdIndex } from '../src/server/schema.ts';
function fixture(count){
 const projectIds=Array.from({length:100},()=>randomUUID()),now='2026-11-30T00:00:00.000Z';
 const rows=Array.from({length:count},(_,n)=>({id:randomUUID(),area_id:null,project_id:n%3?projectIds[n%100]:null,title:'Synthetic reading exercise '+n,description:'Example text only',priority:['low','normal','high'][n%3],status:['todo','in_progress','done','cancelled'][n%4],start_date:null,due_date:n%2?'2026-12-01':null,completed_at:n%4===2?now:null,sort_order:n,created_at:now,updated_at:now,version:1,deleted_at:null,last_operation_id:randomUUID()}));
 return {rows,projectIds};
}
test('S4 parser/index benchmark with1000 and5000 complete synthetic task rows, no Google calls',()=>{
 const results=[];
 for(const count of [1000,5000]){
  const {rows,projectIds}=fixture(count),physical=rows.map(row=>headers.Tasks.map(key=>row[key]??'')),mapping=mapHeaders('Tasks',headers.Tasks),samples=[];
  for(let n=0;n<30;n++){
   const started=performance.now(),parsed=physical.map(row=>parseRow(mapping,row)),index=buildIdIndex(parsed);
   assert.equal(index.size,count);assert.equal(projectIds.length,100);
   assert.ok(parsed.every(row=>row.project_id===null||projectIds.includes(row.project_id)));
   samples.push(performance.now()-started);
  }
  samples.sort((a,b)=>a-b);results.push({taskRows:count,projectReferences:100,samples:30,parseIndexP50Ms:samples[14],parseIndexP95Ms:samples[28],simulatedValuesResponseBytes:Buffer.byteLength(JSON.stringify({values:[headers.Tasks,...physical]}))});
 }
 writeFileSync('docs/evidence/02-full-task-fixture-performance.json',JSON.stringify({status:'PASS_SYNTHETIC_PARSER_BENCHMARK',googleCalls:0,results,limits:'Actual schema parser/index with complete task fields; not Google latency or domain CRUD. Five principals/ten sessions measured in separate broker simulator. Larger fixtures require bounded reads, not a promise of beta capacity.'},null,2));
});
