import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,readJson,safeError,privateHeaders} from '@/server/workspace/http.mjs';
import {importGoogleTask} from '@/server/google-tasks/service.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const result=await importGoogleTask(context,await readJson(request,8192));return NextResponse.json(result,{status:result.status,headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
