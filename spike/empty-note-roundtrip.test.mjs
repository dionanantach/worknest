import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { headers,mapHeaders,parseRow,literalCell } from '../src/server/schema.ts';
import { coreTables,executeCommand,validateCoreState } from '../src/server/workspace/domain.mjs';
test('a title-only note survives Sheets blank/omitted cells as an empty content string',()=>{
 const state=Object.fromEntries([...coreTables,'Settings'].map(t=>[t,[]])),now='2026-12-01T00:00:00.000Z';
 const created=executeCommand(state,{operationId:randomUUID(),table:'Notes',action:'create',id:randomUUID(),expectedVersion:0,data:{title:'Synthetic title-only note'}},now).state;
 const values=headers.Notes.map(k=>{const v=literalCell(created.Notes[0][k]).userEnteredValue;return v?.stringValue??v?.numberValue??v?.boolValue??'';});
 const restored=parseRow(mapHeaders('Notes',headers.Notes),values,'Notes');assert.equal(restored.content,'');assert.equal(restored.is_pinned,false);assert.equal(restored.area_id,null);validateCoreState({...created,Notes:[restored]});
 assert.equal(parseRow(new Map([['content',0]]),[''],'Documents').content,null);
});
