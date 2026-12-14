import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync,mkdirSync,existsSync,rmSync,symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scrubLocalControlBackup } from '../src/server/account/local-backup.mjs';
test('backup deletion reapplies to orphan metadata, preserves other principal and original backup file',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pw-backup-test-')),cwd=process.cwd(),env=process.env.APP_ENV;let db;
 try{process.chdir(root);process.env.APP_ENV='local';mkdirSync('.local-control');db=new DatabaseSync('.local-control/control.sqlite');db.exec("CREATE TABLE credentials(binding text PRIMARY KEY,encrypted text);CREATE TABLE sessions(binding text);CREATE TABLE setup_bindings(binding text);CREATE TABLE operations(binding text,stage text);CREATE TABLE lanes(binding text);INSERT INTO credentials VALUES('other','SYNTHETIC');INSERT INTO sessions VALUES('orphan'),('other');INSERT INTO setup_bindings VALUES('orphan'),('other');INSERT INTO operations VALUES('workspace:orphan','terminal');INSERT INTO lanes VALUES('workspace:orphan');");db.close();
  assert.equal((await scrubLocalControlBackup('orphan')).scrubbed,true);assert.equal(existsSync('.local-control/control.sqlite'),true);db=new DatabaseSync('.local-control/control.sqlite');assert.equal(db.prepare("SELECT count(*) n FROM sessions WHERE binding='orphan'").get().n,0);assert.equal(db.prepare("SELECT count(*) n FROM sessions WHERE binding='other'").get().n,1);assert.equal(db.prepare('SELECT count(*) n FROM credentials').get().n,1);db.close();assert.equal((await scrubLocalControlBackup('orphan')).matched,false);
 }finally{try{db?.close();}catch{}process.chdir(cwd);if(env===undefined)delete process.env.APP_ENV;else process.env.APP_ENV=env;rmSync(root,{recursive:true,force:true});}
});
test('backup with unresolved operation or symbolic-link target is never scrubbed',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pw-backup-pending-')),cwd=process.cwd(),env=process.env.APP_ENV;let db;
 try{process.chdir(root);process.env.APP_ENV='local';mkdirSync('.local-control');db=new DatabaseSync('.local-control/control.sqlite');db.exec("CREATE TABLE credentials(binding text);CREATE TABLE operations(binding text,stage text);INSERT INTO credentials VALUES('test');INSERT INTO operations VALUES('workspace:test','pending');");db.close();await assert.rejects(scrubLocalControlBackup('test'),/LOCAL_BACKUP_PENDING/);db=new DatabaseSync('.local-control/control.sqlite');assert.equal(db.prepare('SELECT count(*) n FROM credentials').get().n,1);db.close();rmSync('.local-control/control.sqlite');symlinkSync(join(root,'original.sqlite'),'.local-control/control.sqlite');db=new DatabaseSync('original.sqlite');db.close();await assert.rejects(scrubLocalControlBackup('test'),/LOCAL_BACKUP_PATH_INVALID/);assert.equal(existsSync('original.sqlite'),true);
 }finally{try{db?.close();}catch{}process.chdir(cwd);if(env===undefined)delete process.env.APP_ENV;else process.env.APP_ENV=env;rmSync(root,{recursive:true,force:true});}
});
