import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSetting,executeCommand,coreTables} from '../src/server/workspace/domain.mjs';
import {readFileSync} from 'node:fs';
const english=JSON.parse(readFileSync(new URL('../src/lib/i18n/en.json',import.meta.url)));
test('locale is allowlisted and versioned in Sheets settings; rejection leaves old state',()=>{
 for(const value of ['id-ID','en-US'])assert.equal(validateSetting('locale',value),value);
 for(const value of ['en','fr-FR',null,'<script>'])assert.throws(()=>validateSetting('locale',value));
 const initial=Object.fromEntries(coreTables.map(t=>[t,[]])),command=(value,expectedVersion,action)=>({operationId:crypto.randomUUID(),table:'Settings',action,id:'locale',expectedVersion,data:{value}});
 initial.Settings=[{key:'locale',value_json:JSON.stringify('id-ID'),version:1}];
 const id=initial;
 const en=executeCommand(id,command('en-US',1,'update')).state;
 assert.equal(JSON.parse(en.Settings.find(r=>r.key==='locale').value_json),'en-US');
 assert.throws(()=>executeCommand(en,command('id-ID',1,'update')),/CONFLICT/);
 assert.equal(JSON.parse(en.Settings.find(r=>r.key==='locale').value_json),'en-US');
 const restored=executeCommand(en,command('id-ID',2,'update')).state;
 assert.equal(JSON.parse(restored.Settings.find(r=>r.key==='locale').value_json),'id-ID');
});
test('English templates preserve every interpolation and cover principal controls',()=>{
 for(const [source,value] of Object.entries(english)){
  assert.deepEqual((source.match(/\{\d+\}/g)??[]).sort(),(value.match(/\{\d+\}/g)??[]).sort(),source);
  assert.ok(value.trim());
 }
 for(const source of ['Bahasa','Hapus tugas','Hari ini','Pengaturan workspace','Simpan pengaturan','Hapus baris draft {0}','Status {0}','Selesai','Dibatalkan'])assert.ok(english[source]);
});
