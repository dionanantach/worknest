import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { appVisibleFiles } from '@/server/documents/service.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);return NextResponse.json({files:await appVisibleFiles(context.google)},{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
