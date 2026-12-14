import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,readJson,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { rateLimit } from '@/server/control/rate-limit.mjs';
import { createWorkspaceExport } from '@/server/account/export.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});await rateLimit(context.vault,context.binding+':export',{limit:5});const result=await createWorkspaceExport(context,await readJson(request));if(result.status!==200||!('bytes' in result))return NextResponse.json({code:'EXPORT_CHECKING'},{status:202,headers:privateHeaders});return new NextResponse(result.bytes,{headers:{...privateHeaders,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="personal-workspace-export.zip"','X-Content-Type-Options':'nosniff','Content-Length':String(result.bytes.byteLength)}});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
