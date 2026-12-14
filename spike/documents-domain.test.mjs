import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID}from'node:crypto';
import {executeCommand,validateCoreState}from'../src/server/workspace/domain.mjs';
const empty=()=>({Settings:[],Areas:[],Projects:[],Tasks:[],Subtasks:[],DailyFocus:[],Documents:[],Relations:[],Notes:[],DailyLogs:[],QuickLinks:[],Reflections:[]});
test('Document links remain link-only, protected metadata server-only, favorite/unlink never imply file deletion',()=>{
 const id=randomUUID(),c={operationId:randomUUID(),table:'Documents',action:'create',id,expectedVersion:0,data:{name:'Synthetic external link',url:'https://example.com/example.pdf'}};
 const result=executeCommand(empty(),c);assert.equal(result.state.Documents[0].availability,'link_only');assert.equal(result.state.Documents[0].drive_file_id,null);validateCoreState(result.state);
 const favorite=executeCommand(result.state,{...c,operationId:randomUUID(),action:'update',expectedVersion:1,data:{is_favorite:true}});assert.equal(favorite.state.Documents[0].is_favorite,true);
 const deleted=executeCommand(favorite.state,{...c,operationId:randomUUID(),action:'delete',expectedVersion:2,data:{}});assert.ok(deleted.state.Documents[0].deleted_at);assert.equal(deleted.changes.length,1);
 assert.throws(()=>executeCommand(empty(),{...c,data:{...c.data,source_type:'app_upload',drive_file_id:'arbitrary',mime_type:'application/pdf',availability:'available'}}),/FILE_METADATA_SERVER_ONLY/);
 for(const url of ['javascript:alert(1)','https://user:password@example.com/','http://example.com/'])assert.throws(()=>executeCommand(empty(),{...c,data:{...c.data,url}}));
 assert.throws(()=>executeCommand(empty(),{...c,data:{...c.data,tags_json:JSON.stringify(Array(11).fill('tag'))}}),/INVALID_TAGS/);
});
