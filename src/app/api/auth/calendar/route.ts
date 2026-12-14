import { NextRequest,NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { begin,checkOrigin,cookieOptions,pendingCookie,sessionCookie,vault } from '@/server/auth/development.mjs';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
export async function POST(request:NextRequest){
 let store;
 try{
  checkOrigin(request);store=vault();const id=request.cookies.get(sessionCookie)?.value,binding=id?await store.authorize(id):null;
  if(!binding)return NextResponse.json({code:'SESSION_EXPIRED'},{status:401,headers});
  const form=await request.formData(),given=Buffer.from(typeof form.get('csrf')==='string'?String(form.get('csrf')):''),expected=Buffer.from(store.hash(id+':calendar'));
  if(given.length!==expected.length||!timingSafeEqual(given,expected))return NextResponse.json({code:'FORBIDDEN'},{status:403,headers});
  const pending=await begin(store,{calendarBinding:binding}),response=NextResponse.redirect(pending.url,303);
  response.cookies.set(pendingCookie,pending.id,{...cookieOptions,sameSite:'lax',maxAge:600});for(const [key,value]of Object.entries(headers))response.headers.set(key,value);return response;
 }catch(error){return NextResponse.json({code:error instanceof Error&&error.message==='FORBIDDEN'?'FORBIDDEN':'DEPENDENCY_UNAVAILABLE'},{status:error instanceof Error&&error.message==='FORBIDDEN'?403:503,headers});}
 finally{store?.close();}
}
