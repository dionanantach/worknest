import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,safeError,privateHeaders} from '@/server/workspace/http.mjs';
import {driveSourceContext} from '@/server/documents/drive-connections.mjs';
import {browseDriveFolder} from '@/server/documents/service.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);return NextResponse.json(await browseDriveFolder(await driveSourceContext(context,request.nextUrl.searchParams.get('source')),request.nextUrl.searchParams.get('folderId'),request.nextUrl.searchParams.get('mode')??'app',request.nextUrl.searchParams.get('pageToken')),{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
