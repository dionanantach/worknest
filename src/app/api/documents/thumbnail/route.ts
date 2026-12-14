import {NextRequest,NextResponse} from 'next/server';
import {workspaceContext,privateHeaders} from '@/server/workspace/http.mjs';
import {driveThumbnail} from '@/server/documents/thumbnail.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);if(request.nextUrl.searchParams.get('workspaceKey')!==context.pointer.workspace)return new NextResponse(null,{status:409,headers:privateHeaders});const result=await driveThumbnail(context,request.nextUrl.searchParams.get('source')??'workspace',request.nextUrl.searchParams.get('fileId'));return new NextResponse(new Uint8Array(result.bytes),{headers:{...privateHeaders,'Content-Type':result.mime??'image/png','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'"}});}catch{return new NextResponse(null,{status:404,headers:privateHeaders});}finally{context?.vault.close();}}
