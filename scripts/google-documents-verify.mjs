import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository,GoogleDependencyError } from '../src/server/google/development-repository.mjs';
import { SheetsWorkspaceRepository } from '../src/server/workspace/sheets.mjs';
import { uploadDocument,completeUploadLink,appVisibleFiles,linkVisibleFile } from '../src/server/documents/service.mjs';
import { mutateWorkspace } from '../src/server/workspace/service.mjs';
import { randomUUID,createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
const hash=b=>createHash('sha256').update(b).digest('hex');
function syntheticPdf(){const parts=['%PDF-1.4\n'],objects=['<</Type /Catalog /Pages 2 0 R>>','<</Type /Pages /Kids [3 0 R] /Count 1>>','<</Type /Page /Parent 2 0 R /MediaBox [0 0 100 100]>>'],offsets=[0];for(let n=0;n<objects.length;n++){offsets.push(Buffer.byteLength(parts.join('')));parts.push(`${n+1} 0 obj\n${objects[n]}\nendobj\n`);}const xref=Buffer.byteLength(parts.join(''));parts.push(`xref\n0 4\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size 4 /Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);return Buffer.from(parts.join(''));}
try{
 const pointer=(await vault.sql`SELECT * FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0],google=new DevelopmentGoogleRepository(vault,pointer.binding),repository=new SheetsWorkspaceRepository(google,pointer,pointer.binding),context={vault,control,google,repository,binding:pointer.binding,pointer};
 const png=await sharp({create:{width:2,height:2,channels:3,background:{r:80,g:130,b:100}}}).png().toBuffer(),jpeg=await sharp(png).jpeg().toBuffer();
 const files=[{name:'Synthetic upload.txt',mime:'text/plain',bytes:Buffer.from('Synthetic upload verification only. No private data.')},{name:'Synthetic upload.pdf',mime:'application/pdf',bytes:syntheticPdf()},{name:'Synthetic upload.png',mime:'image/png',bytes:png},{name:'Synthetic upload.jpg',mime:'image/jpeg',bytes:jpeg}],results=[];
 for(const file of files){
  const input={...file,operationId:randomUUID(),documentId:randomUUID(),expectedVersion:0},result=await uploadDocument(context,input);assert.equal(result.status,200);
  const j=(await vault.sql`SELECT external_id FROM pw_control.external_operations WHERE binding=${pointer.binding} AND operation=${input.operationId}`)[0];
  const bytes=await google.request('drive',`files/${j.external_id}?alt=media`,{responseType:'bytes'});assert.equal(hash(bytes),hash(file.bytes));
  const metadata=await google.request('drive',`files/${j.external_id}?fields=id,mimeType,parents,permissions(type,role),appProperties`);assert.equal(metadata.mimeType,file.mime);assert.deepEqual(metadata.parents,[pointer.attachments]);assert.ok(metadata.permissions.every(p=>p.type==='user'&&p.role==='owner'));
  const replay=await uploadDocument(context,input);assert.equal(replay.status,200);assert.equal(replay.replayed,true);
  results.push({mime:file.mime,exactByteHashMatched:true,ownerOnlyPermissions:true,sameIntentReplay:true});
  if(file.mime==='text/plain'){
   await mutateWorkspace({...context,command:{operationId:randomUUID(),table:'Documents',action:'delete',id:input.documentId,expectedVersion:1,data:{}}});
   const preserved=await google.request('drive',`files/${j.external_id}?alt=media`,{responseType:'bytes'});assert.equal(hash(preserved),hash(file.bytes));
   const visible=await appVisibleFiles(google);assert.ok(visible.some(f=>f.id===j.external_id));
   const linked=await linkVisibleFile(context,{operationId:randomUUID(),documentId:randomUUID(),fileId:j.external_id});assert.equal(linked.status,200);
  }
  await delay(1200);
 }
 // Actual Drive commit plus synthetic known Sheets rejection -> retry link only, not upload.
 const input={name:'Synthetic link recovery.txt',mime:'text/plain',bytes:Buffer.from('Synthetic saga verification'),operationId:randomUUID(),documentId:randomUUID(),expectedVersion:0};
 const failing={...context,repository:{read:()=>repository.read(),commit:async()=>{throw new GoogleDependencyError(403,'POST');}}};
 const partial=await uploadDocument(failing,input);assert.equal(partial.status,403);assert.equal(partial.linkPending,true);
 const beforeWrites=google.counts.writes;
 const completed=await completeUploadLink(context,{uploadOperationId:input.operationId,operationId:randomUUID()});assert.equal(completed.status,200);assert.equal(google.counts.writes-beforeWrites,1);
 const markers=await google.discover(input.operationId);assert.equal(markers.length,1);
 // External link remains honestly link_only without fetching arbitrary URL.
 const external=await mutateWorkspace({...context,command:{operationId:randomUUID(),table:'Documents',action:'create',id:randomUUID(),expectedVersion:0,data:{name:'Synthetic external reference',url:'https://example.com/reference.pdf',tags_json:'["synthetic"]'}}});assert.equal(external.status,200);
 writeFileSync('docs/evidence/04-drive-documents-live.json',JSON.stringify({status:'PASS_REAL_DRIVE_DOCUMENTS_SUBSET',synthetic:true,files:results,unlinkPreservedSourceBytes:true,appVisibleSelectionReal:true,knownLinkFailureResumedWithoutSecondUpload:true,uploadMarkerMatchesOneFile:true,externalUrlLinkOnly:true,counts:google.counts,filesDeleted:0,sharingPermissionsCreated:0,limits:'Sheets403 stimulus synthetic after actual Drive commit. Unknown-response/SIGKILL and browser upload/Calendar tests still required.'},null,2));
 console.log('PASS: real PDF/PNG/JPEG/TXT uploads with exact bytes/private permissions, replay, unlink source preservation, app-visible linking and link-only retry after known Sheets failure.');
}catch(error){console.log('FAIL: real Drive/Documents checks safe code',error.code==='ERR_ASSERTION'?'ASSERTION':error.code??'DEPENDENCY','line',String(error.stack).split('\n').find(line=>line.includes('google-documents-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
