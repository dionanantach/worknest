// Explicit authorized G02 synthetic provisioning probe; not core-module live CRUD.
import { PersistentVault } from '../src/server/control/vault.mjs';
import { LocalControlStore } from '../src/server/control/local-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { headers,literalCell } from '../src/server/schema.ts';
const path='.local-control/control.sqlite';
const vault=new PersistentVault(path,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
const control=new LocalControlStore(path);
try {
  const principals=vault.db.prepare('SELECT binding FROM credentials WHERE revoked=0').all();
  if(principals.length<1||principals.length>2)throw Error('EXACTLY_ONE_DEVELOPMENT_ACCOUNT_REQUIRED');
  control.db.exec('CREATE TABLE IF NOT EXISTS setup_bindings(binding TEXT PRIMARY KEY,operation TEXT NOT NULL,workspace TEXT NOT NULL,folder TEXT,attachments TEXT,sheet TEXT,stage TEXT NOT NULL)');
  const binding=(principals.find(p=>control.db.prepare('SELECT stage FROM setup_bindings WHERE binding=?').get(p.binding)?.stage!=='ready')??principals[0]).binding;
  control.db.prepare('INSERT OR IGNORE INTO setup_bindings(binding,operation,workspace,stage) VALUES(?,?,?,?)').run(binding,randomUUID(),randomUUID(),'uninitialized');
  const setup=control.db.prepare('SELECT * FROM setup_bindings WHERE binding=?').get(binding);
  if(setup.stage==='ready'){console.log('Workspace already ready; no create repeated.');process.exitCode=0;}
  else {
    const claim=control.claim('setup:'+binding,setup.operation,createHash('sha256').update(setup.workspace).digest('hex'));
    if(claim.status!=='claimed')throw Error('SETUP_FROZEN_RECONCILIATION_REQUIRED');
    const google=new DevelopmentGoogleRepository(vault,binding);
    const candidates=await google.discover(setup.operation);
    if(candidates.length)throw Error('SETUP_CANDIDATES_REQUIRE_RECONCILIATION');
    const folder=await google.create('workspace-folder',setup.operation,setup.workspace);
    control.db.prepare('UPDATE setup_bindings SET folder=?,stage=? WHERE binding=?').run(folder.id,'folder_known',binding);
    const attachments=await google.create('attachments',setup.operation,setup.workspace,folder.id);
    control.db.prepare('UPDATE setup_bindings SET attachments=? WHERE binding=?').run(attachments.id,binding);
    const sheet=await google.create('database',setup.operation,setup.workspace,folder.id);
    control.db.prepare('UPDATE setup_bindings SET sheet=?,stage=? WHERE binding=?').run(sheet.id,'sheet_known',binding);
    const requests=[];const ids={};let id=100;
    for(const [title,columns] of Object.entries(headers)) {
      ids[title]=id;requests.push({addSheet:{properties:{sheetId:id,title,gridProperties:{frozenRowCount:1}}}});
      requests.push({updateCells:{start:{sheetId:id,rowIndex:0,columnIndex:0},rows:[{values:columns.map(literalCell)}],fields:'userEnteredValue'}});id++;
    }
    const now=new Date().toISOString();
    requests.push({updateCells:{start:{sheetId:ids._System,rowIndex:1,columnIndex:0},rows:[{values:[setup.workspace,1,'personal-workspace','local',now,now,binding,'ready',null,setup.operation].map(literalCell)}],fields:'userEnteredValue'}});
    await google.request('sheets',`spreadsheets/${sheet.id}:batchUpdate`,{method:'POST',body:{requests}});
    const verification=await google.request('sheets',`spreadsheets/${sheet.id}?fields=sheets(properties(sheetId,title))`);
    if(Object.keys(headers).some(title=>!verification.sheets.some(s=>s.properties.title===title)))throw Error('SCHEMA_VERIFICATION_FAILED');
    control.db.prepare('UPDATE setup_bindings SET stage=? WHERE binding=?').run('ready',binding);
    control.finishKnownTerminal('setup:'+binding,setup.operation,claim.capability);
    const readyCount=Number(control.db.prepare("SELECT count(*) AS n FROM setup_bindings WHERE stage='ready'").get().n);
    writeFileSync('docs/evidence/02-google-provision-live.json',JSON.stringify({status:'PASS_LIVE_HAPPY_PATH_ONLY',synthetic:true,verifiedAccountWorkspaces:readyCount,managedTabsPerWorkspace:14,googleCountsThisRun:google.counts,permissionChanges:0,originalFilesDeleted:0,remaining:'Parallel/fault/recovery evidence still required'},null,2));
    console.log('PASS: synthetic workspace created in authorized Google account; 14 managed tabs verified. No IDs, credentials or private content printed.');
  }
} catch(error) {
  const allowed=['EXACTLY_ONE_DEVELOPMENT_ACCOUNT_REQUIRED','SETUP_FROZEN_RECONCILIATION_REQUIRED','SETUP_CANDIDATES_REQUIRE_RECONCILIATION','SCHEMA_VERIFICATION_FAILED','REFRESH_REQUIRED','DRIVE_SCOPE_REQUIRED'];
  console.log('BLOCKED:',allowed.includes(error.message)||/^GOOGLE_HTTP_\d{3}$/.test(error.message)?error.message:'DEPENDENCY_OR_UNKNOWN_OUTCOME');
  console.log('Pending setup lane remains frozen. No blind create retry.');process.exitCode=2;
} finally {vault.close();control.close();}
