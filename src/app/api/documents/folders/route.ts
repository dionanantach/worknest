import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,safeError,privateHeaders,readJson} from '@/server/workspace/http.mjs';
import {inspectFolderParent,createDriveFolder} from '@/server/documents/folders.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);return NextResponse.json(await inspectFolderParent(context,request.nextUrl.searchParams.get('source')??'workspace',request.nextUrl.searchParams.get('parentId')),{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const result=await createDriveFolder(context,await readJson(request,4096));return NextResponse.json(result,{status:result.status,headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
