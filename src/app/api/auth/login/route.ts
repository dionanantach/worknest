import { NextRequest, NextResponse } from 'next/server';
import { begin, checkOrigin, cookieOptions, pendingCookie, vault } from '@/server/auth/development.mjs';
export const runtime='nodejs';
export async function POST(request:NextRequest) {
  let store;
  try {
    checkOrigin(request); store=vault(); const result=await begin(store);
    const response=NextResponse.redirect(result.url,303);
    response.headers.set('Cache-Control','private, no-store'); response.headers.set('Referrer-Policy','no-referrer');
    response.cookies.set(pendingCookie,result.id,{...cookieOptions,sameSite:'lax',maxAge:600}); return response;
  } catch (error) { const forbidden=error instanceof Error && error.message==='FORBIDDEN'; return NextResponse.json({code:forbidden?'FORBIDDEN':'AUTH_START_UNAVAILABLE',message:'Login belum dapat dimulai.'},{status:forbidden?403:503,headers:{'Cache-Control':'private, no-store'}}); }
  finally {store?.close();}
}
