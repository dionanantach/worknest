import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,readJson,safeError,privateHeaders} from '@/server/workspace/http.mjs';
import {saveDriveShortcut} from '@/server/documents/service.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const result=await saveDriveShortcut(context,await readJson(request,4096));return NextResponse.json(result,{status:result.status,headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
