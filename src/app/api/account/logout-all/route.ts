import { receiptCookie } from '@/server/account/lifecycle.mjs';
import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,readJson,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { sessionCookie,cookieOptions } from '@/server/auth/development.mjs';
import { validateUuid } from '@/server/schema';
export const runtime='nodejs';
export async function POST(request:NextRequest){let context;try{context=await workspaceContext(request,{write:true});const input=await readJson(request);if(!validateUuid(input.operationId)||input.expectedVersion!==1||Object.keys(input).some(k=>!['operationId','expectedVersion'].includes(k)))return NextResponse.json({code:'VALIDATION'},{status:400,headers:privateHeaders});await context.vault.sql`DELETE FROM pw_control.sessions WHERE binding=${context.binding}`;const response=NextResponse.json({status:'signed_out',workspacePreserved:true},{headers:privateHeaders});response.cookies.set(receiptCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});response.cookies.set(sessionCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});response.headers.set('Clear-Site-Data','"cache", "storage"');return response;}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
