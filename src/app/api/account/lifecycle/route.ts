import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,readJson,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { startLifecycle } from '@/server/account/lifecycle.mjs';
import { sessionCookie,cookieOptions } from '@/server/auth/development.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const result=await startLifecycle(context,await readJson(request));const response=NextResponse.json(result,{status:result.status,headers:privateHeaders});if('localAccessRevoked' in result&&result.localAccessRevoked){response.cookies.set(sessionCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});response.headers.set('Clear-Site-Data','"cache", "storage"');}return response;}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
