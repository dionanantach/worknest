import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,readJson,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { previewLifecycle,receiptCookie } from '@/server/account/lifecycle.mjs';
import { cookieOptions } from '@/server/auth/development.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const {receipt,...result}=await previewLifecycle(context,await readJson(request));const response=NextResponse.json(result,{headers:privateHeaders});response.cookies.set(receiptCookie,receipt,{...cookieOptions,sameSite:'lax',maxAge:2592000});return response;}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
