import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,safeError,privateHeaders} from '@/server/workspace/http.mjs';
import {listDriveAccounts} from '@/server/documents/drive-connections.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);return NextResponse.json({accounts:await listDriveAccounts(context)},{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
