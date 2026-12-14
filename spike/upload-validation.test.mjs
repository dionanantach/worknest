import test from 'node:test';import assert from 'node:assert/strict';
import { validateUpload } from '../src/server/documents/validation.mjs';
test('actual upload validator accepts only bounded allowed types and rejects forged MIME/active/executable data',()=>{
 assert.equal(validateUpload(Buffer.from('Synthetic plain text'),'example.txt','text/plain').mime,'text/plain');
 assert.equal(validateUpload(Buffer.from('%PDF-1.7\n%%EOF'),'example.pdf','application/pdf').name,'example.pdf');
 assert.equal(validateUpload(Buffer.from([137,80,78,71,13,10,26,10,0]),'example.png','image/png').mime,'image/png');
 assert.equal(validateUpload(Buffer.from([255,216,255,0,255,217]),'example.jpeg','image/jpeg').mime,'image/jpeg');
 for(const [bytes,name,mime] of [[Buffer.alloc(3*1024*1024+1),'large.txt','text/plain'],[Buffer.from('<html>active'),'fake.txt','text/plain'],[Buffer.from('<svg/>'),'fake.svg','image/svg+xml'],[Buffer.from('MZ executable'),'fake.txt','text/plain'],[Buffer.from('not png'),'fake.png','image/png'],[Buffer.from('%PDF-1.7'),'fake.exe','application/pdf'],[Buffer.from([0xff,0xfe,0]),'fake.txt','text/plain']])assert.throws(()=>validateUpload(bytes,name,mime));
});
