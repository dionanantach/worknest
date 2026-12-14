import {DomainError} from '../workspace/domain.mjs';
import {driveSourceContext} from './drive-connections.mjs';
export function thumbnailUrl(value){
 let url;try{url=new URL(value);}catch{throw new DomainError('PREVIEW_UNAVAILABLE',404);}
 if(url.protocol!=='https:'||url.port||url.username||url.password||!/^lh[0-9]+\.googleusercontent\.com$/.test(url.hostname))throw new DomainError('PREVIEW_UNAVAILABLE',404);
 return url;
}
// Only a provider-generated thumbnail, never original media or a caller-supplied URL.
export async function driveThumbnail(context,source,id,{fetcher=fetch}={}){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{5,200}$/.test(id)||id===context.pointer.sheet)throw new DomainError('PREVIEW_UNAVAILABLE',404);
 const selected=await driveSourceContext(context,source);
 const file=await selected.google.request('drive',`files/${id}?supportsAllDrives=true&fields=id,trashed,mimeType,thumbnailLink`);
 if(file.id!==id||file.trashed||file.mimeType==='application/vnd.google-apps.folder'||!file.thumbnailLink)throw new DomainError('PREVIEW_UNAVAILABLE',404);
 const url=thumbnailUrl(file.thumbnailLink);
 // The metadata GET refreshes expired credentials before we read the server-only token.
 const credential=await context.vault.credential(selected.binding);
 if(!credential?.value.access_token)throw new DomainError('PREVIEW_UNAVAILABLE',404);
 const response=await fetcher(url,{headers:{Authorization:'Bearer '+credential.value.access_token},redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'});
 const mime=response.headers.get('content-type')?.split(';')[0];
 if(!response.ok||!['image/png','image/jpeg','image/webp'].includes(mime)||Number(response.headers.get('content-length')??0)>1048576){await response.body?.cancel();throw new DomainError('PREVIEW_UNAVAILABLE',404);}
 const reader=response.body?.getReader();if(!reader)throw new DomainError('PREVIEW_UNAVAILABLE',404);let length=0;const chunks=[];
 while(true){const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>1048576){await reader.cancel();throw new DomainError('PREVIEW_UNAVAILABLE',404);}chunks.push(Buffer.from(part.value));}
 const bytes=Buffer.concat(chunks);
 const valid=mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
 if(!valid)throw new DomainError('PREVIEW_UNAVAILABLE',404);
 return {bytes,mime};
}
