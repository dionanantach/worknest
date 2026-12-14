import { NextRequest,NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { checkOrigin,sessionCookie,vault } from '@/server/auth/development.mjs';
import { NeonControlStore } from '@/server/control/neon-store.mjs';
import { DevelopmentGoogleRepository } from '@/server/google/development-repository.mjs';
import { provisionWorkspace } from '@/server/google/provision.mjs';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
export async function POST(request:NextRequest){
 let store;
 try{
  checkOrigin(request);store=vault();const id=request.cookies.get(sessionCookie)?.value;
  const binding=id?await store.authorize(id):null;
  if(!binding)return NextResponse.json({code:'SESSION_EXPIRED'},{status:401,headers});
  if(Number(request.headers.get('content-length')??0)>4096)return NextResponse.json({code:'VALIDATION'},{status:413,headers});
  const data=await request.formData(),csrf=data.get('csrf'),expected=store.hash(id+':setup');
  if(typeof csrf!=='string'||!/^[a-f0-9]{64}$/.test(csrf)||csrf.length!==expected.length||!timingSafeEqual(Buffer.from(csrf),Buffer.from(expected)))return NextResponse.json({code:'FORBIDDEN'},{status:403,headers});
  if(process.env.CONTROL_PROVIDER!=='neon-development')throw Error('INTEGRATION_NOT_CONFIGURED');
  const result=await provisionWorkspace(store,new NeonControlStore(process.env.CONTROL_DATABASE_URL),new DevelopmentGoogleRepository(store,binding),binding);
  if(request.headers.get('accept')?.includes('text/html'))return NextResponse.redirect(new URL(result.status==='ready'?'/':'/auth/development?setup=checking',process.env.APP_ORIGIN),303);
  return NextResponse.json(result,{status:result.status==='ready'?200:202,headers});
 }catch(error){
  const code=error instanceof Error&&['FORBIDDEN','WORKSPACE_TRASHED','SCHEMA_REPAIR_REQUIRED','WORKSPACE_BINDING_MISMATCH'].includes(error.message)?error.message:'DEPENDENCY_UNAVAILABLE';
  return NextResponse.json({code},{status:code==='FORBIDDEN'?403:503,headers});
 }finally{store?.close();}
}
