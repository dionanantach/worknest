import { receiptCookie } from '@/server/account/lifecycle.mjs';
import { NextRequest,NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { checkOrigin,cookieOptions,sessionCookie,vault } from '@/server/auth/development.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest){
  let store;
  try {
    const origin=checkOrigin(request);store=vault();const id=request.cookies.get(sessionCookie)?.value;
    if(!id||!await store.authorize(id))return NextResponse.json({code:'SESSION_EXPIRED'},{status:401,headers:{'Cache-Control':'private, no-store'}});
    const form=await request.formData(),csrf=form.get('csrf');
    const expected=Buffer.from(store.hash(id+':logout')),given=Buffer.from(typeof csrf==='string'?csrf:'');
    if(given.length!==expected.length||!timingSafeEqual(given,expected))return NextResponse.json({code:'FORBIDDEN'},{status:403,headers:{'Cache-Control':'private, no-store'}});
    await store.logout(id);const response=NextResponse.redirect(new URL('/auth/development',origin),303);
    response.cookies.set(receiptCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});response.cookies.set(sessionCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});response.headers.set('Cache-Control','private, no-store');response.headers.set('Clear-Site-Data','"cache", "storage"');return response;
  } catch(error){const forbidden=error instanceof Error&&error.message==='FORBIDDEN';return NextResponse.json({code:forbidden?'FORBIDDEN':'DEPENDENCY_UNAVAILABLE'},{status:forbidden?403:503,headers:{'Cache-Control':'private, no-store'}});}
  finally{store?.close();}
}
