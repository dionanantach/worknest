import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,readFormData,privateHeaders,safeError} from '@/server/workspace/http.mjs';
import {rateLimit} from '@/server/control/rate-limit.mjs';
import {DomainError} from '@/server/workspace/domain.mjs';
import {inspectArchive} from '@/server/account/archive-inspection.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});await rateLimit(context.vault,context.binding+':inspect-archive',{limit:5});const form=await readFormData(request,8*1024*1024+65536),file=form.get('file');if(!(file instanceof File)||file.size>8*1024*1024||!file.name.toLowerCase().endsWith('.zip'))throw new DomainError('ARCHIVE_INVALID',422);const snapshot=await context.repository.read();return NextResponse.json(inspectArchive(new Uint8Array(await file.arrayBuffer()),snapshot.state,context.pointer),{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
