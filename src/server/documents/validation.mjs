import { DomainError } from '../workspace/domain.mjs';
const allowed={'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg','text/plain':'.txt'};
export function validateUpload(bytes,name,mime){
 if(!Buffer.isBuffer(bytes)||!bytes.length)throw new DomainError('EMPTY_FILE');
 if(bytes.length>3*1024*1024)throw new DomainError('UPLOAD_TOO_LARGE',413);
 if(typeof name!=='string'||typeof mime!=='string'||!allowed[mime])throw new DomainError('FILE_TYPE_NOT_ALLOWED');
 const extension=name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
 if(extension!==allowed[mime]&&!(mime==='image/jpeg'&&extension==='.jpeg'))throw new DomainError('MIME_EXTENSION_MISMATCH');
 const png=Buffer.from([137,80,78,71,13,10,26,10]);
 if(mime==='application/pdf'&&!bytes.subarray(0,5).equals(Buffer.from('%PDF-'))||mime==='image/png'&&!bytes.subarray(0,8).equals(png)||mime==='image/jpeg'&&!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217))throw new DomainError('FILE_SIGNATURE_MISMATCH');
 if(mime==='text/plain'){
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new DomainError('FILE_SIGNATURE_MISMATCH');}
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)||/^\s*(?:<!doctype\s+html|<html\b|<svg\b|<script\b|#!|MZ|%PDF-)/i.test(text))throw new DomainError('FILE_SIGNATURE_MISMATCH');
 }
 const safeName=name.replace(/[\\/\u0000-\u001f<>:"|?*]/g,'_').trim().slice(0,160);if(!safeName)throw new DomainError('VALIDATION');
 return {name:safeName,mime,bytes};
}
export function httpsUrl(value){try{const url=new URL(value);return typeof value==='string'&&value.length<=2048&&url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}}
