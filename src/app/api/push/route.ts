import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,privateHeaders,safeError,readJson} from '@/server/workspace/http.mjs';
import {pushState,mutatePush} from '@/server/push/service.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);return NextResponse.json(await pushState(context,request.nextUrl.searchParams.get('endpointHash')),{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const result=await mutatePush(context,await readJson(request,8192));return NextResponse.json(result,{status:result.status,headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
