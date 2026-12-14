import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTE_PREFIX,readNoteDocument,writeNoteDocument,notePlainText,validNoteDocument} from '../src/lib/note-document.ts';
test('legacy notes retain paragraphs, lists, numbering, check states and safe literal HTML',()=>{
 const value='**Tebal**\n*miring*\n- satu\n- dua\n3. ketiga\n- [x] selesai\n> kutipan\n<img src=x onerror=alert(1)>';
 const doc=readNoteDocument(value);assert.equal(validNoteDocument(doc),true);assert.equal(doc.content[2].type,'bulletList');assert.equal(doc.content[2].content.length,2);assert.equal(doc.content[3].attrs.start,3);doc.content[3].attrs.type=null;assert.equal(validNoteDocument(doc),true);assert.equal(doc.content[4].content[0].attrs.checked,true);assert.ok(notePlainText(writeNoteDocument(doc)).includes('<img src=x onerror=alert(1)>'));
});
test('structured note roundtrip preserves combined marks, hard breaks, nested lists and literal markup',()=>{
 const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'**literal**',marks:[{type:'bold'},{type:'italic'},{type:'underline'}]},{type:'hardBreak'},{type:'text',text:'berikutnya'}]},{type:'taskList',content:[{type:'taskItem',attrs:{checked:true},content:[{type:'paragraph',content:[{type:'text',text:'langkah'}]}]}]}]};
 assert.equal(validNoteDocument(doc),true);assert.deepEqual(readNoteDocument(writeNoteDocument(doc)),doc);assert.equal(notePlainText(writeNoteDocument(doc)),'**literal**\nberikutnya\nlangkah');assert.equal(writeNoteDocument({type:'doc',content:[{type:'paragraph'}]}),'');
});
test('untrusted rich payload rejects executable nodes, attributes, invalid marks and excess depth',()=>{
 for(const node of [{type:'image',attrs:{src:'https://example.com/private'}},{type:'paragraph',attrs:{onclick:'alert(1)'}},{type:'paragraph',content:[{type:'text',text:'link',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]}]}]){
  const doc={type:'doc',content:[node]};assert.equal(validNoteDocument(doc),false);assert.ok(notePlainText(NOTE_PREFIX+JSON.stringify(doc)).includes(NOTE_PREFIX.trim()));
 }
 let node={type:'paragraph'};for(let i=0;i<15;i++)node={type:'blockquote',content:[node]};assert.equal(validNoteDocument({type:'doc',content:[node]}),false);
});
