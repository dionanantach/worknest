import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,readJson,safeError,privateHeaders,measuredHeaders } from '@/server/workspace/http.mjs';
import { mutateWorkspace } from '@/server/workspace/service.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){
 let context;
 try{context=await workspaceContext(request,{write:true});const command=await readJson(request),result=await mutateWorkspace({...context,command});return NextResponse.json(result,{status:result.status,headers:measuredHeaders(context,result.metrics)});}
 catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}
 finally{context?.vault.close();}
}
