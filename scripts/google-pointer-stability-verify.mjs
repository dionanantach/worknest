import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '../src/server/google/development-repository.mjs';
import { inspectWorkspace } from '../src/server/google/provision.mjs';
import { randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),c=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
try{
 const p=(await v.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0],g=new DevelopmentGoogleRepository(v,p.binding);
 const file=await g.request('drive',`files/${p.sheet}?fields=id,name,parents,appProperties`);
 assert.equal(file.appProperties.pw_workspace,p.workspace);assert.equal(file.appProperties.pw_role,'database');assert.equal(file.appProperties.pw_env,'local');assert.deepEqual(file.parents,[p.folder]);
 const operation=randomUUID(),claim=await c.claim('workspace:'+p.binding,operation,createHash('sha256').update(operation).digest('hex'));assert.equal(claim.status,'claimed');await c.submitted('workspace:'+p.binding,operation,claim.capability);
 await g.request('drive',`files/${p.sheet}?addParents=${p.attachments}&removeParents=${p.folder}&fields=id,parents`,{method:'PATCH',body:{name:'Synthetic pointer stability verification'}});
 await inspectWorkspace(g,p,p.binding);
 // Restore only after preceding mutation and read have a known successful result.
 await g.request('drive',`files/${p.sheet}?addParents=${p.folder}&removeParents=${p.attachments}&fields=id,parents`,{method:'PATCH',body:{name:file.name}});
 const restored=await g.request('drive',`files/${p.sheet}?fields=name,parents`);assert.equal(restored.name,file.name);assert.deepEqual(restored.parents,file.parents);
 await c.finishKnownTerminal('workspace:'+p.binding,operation,claim.capability);
 writeFileSync('docs/evidence/02-google-pointer-stability.json',JSON.stringify({status:'PASS_REAL_GOOGLE_RENAME_MOVE',syntheticAppCreatedDatabaseOnly:true,pointerRemainedSame:true,schemaVerifiedWhileRenamedAndMoved:true,originalSyntheticNameAndParentRestored:true,filesCreated:0,filesDeleted:0,permissionsChanged:0,counts:g.counts},null,2));
 console.log('PASS: authorized synthetic DB remained bound/valid after real Drive rename+move; original synthetic name and parent restored, no file/permission deletion.');
}catch{console.log('FAIL: synthetic pointer stability; no blind compensating write on unknown result. Lane remains frozen. No raw metadata printed.');process.exitCode=1;}
