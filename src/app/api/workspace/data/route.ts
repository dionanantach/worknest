import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,safeError,privateHeaders,measuredHeaders } from '@/server/workspace/http.mjs';
import { overviewAgenda } from '@/server/calendar/overview.mjs';
import { publicSnapshot } from '@/server/workspace/sheets.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){
 let context;
 try{context=await workspaceContext(request);const snapshot=await context.repository.read();const dto={...publicSnapshot(snapshot,context.pointer),...(request.nextUrl.searchParams.get('overview')==='1'?{agenda:await overviewAgenda(context,snapshot)}:{})};return NextResponse.json({snapshot:dto,csrf:context.csrf},{headers:measuredHeaders(context)});}
 catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}
 finally{context?.vault.close();}
}
