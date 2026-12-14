import { NextRequest, NextResponse } from 'next/server';
import { operationalLog } from '@/server/security/operational-log.mjs';
import { receiptCookie } from '@/server/account/lifecycle.mjs';
import { callback, checkHost, cookieOptions, pendingCookie, sessionCookie, vault } from '@/server/auth/development.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest) {
  let store;
  let origin:string|undefined;
  try {
    origin=checkHost(request); store=vault();
    // Next may expose its internal localhost origin. Host was verified against the exact
    // configured origin above; derive the registered redirect URI from that trusted value.
    const callbackUrl=new URL('/api/auth/callback',origin);
    callbackUrl.search=new URL(request.url).search;
    const {session,tasksRequested,tasksGranted,calendarRequested,calendarGranted,reauthRequested,driveRequested,driveGranted,driveAttachment,preserveSession}=await callback(store,callbackUrl,request.cookies.get(pendingCookie)?.value,request.cookies.get(sessionCookie)?.value);
    const response=NextResponse.redirect(new URL(tasksRequested?(tasksGranted?'/?view=Tasks&tasks=connected':'/?view=Tasks&tasks=not-granted'):driveAttachment?'/?view=documents&drive=source-connected':reauthRequested?'/?reauth=complete':driveRequested?(driveGranted?'/?view=documents&drive=connected':'/?view=documents&drive=not-granted'):calendarRequested?(calendarGranted?'/?calendar=connected':'/?calendar=not-granted'):'/',origin),303);
    if(!preserveSession){response.cookies.set(receiptCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});
    response.cookies.set(sessionCookie,session!,{...cookieOptions,sameSite:'lax',maxAge:604800});}
    response.cookies.set(pendingCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});
    response.headers.set('Cache-Control','private, no-store'); response.headers.set('Referrer-Policy','no-referrer'); return response;
  } catch (error) {
    const allow=['OAUTH_REJECTED','OAUTH_STATE_MISSING_OR_EXPIRED','CALLBACK_ORIGIN_MISMATCH','IDENTITY_REJECTED','ACCOUNT_MISMATCH','FORBIDDEN','INTEGRATION_NOT_CONFIGURED'];
    const code=error instanceof Error && allow.includes(error.message)?error.message:'OIDC_VALIDATION_OR_DEPENDENCY_FAILURE';
    operationalLog('oauth_callback_failure',code);
    // No raw error/code/token in response, logs or redirect URL.
    if(origin){
      const response=NextResponse.redirect(new URL(error&&typeof error==='object'&&'driveAttachment' in error&&error.driveAttachment?(error instanceof Error&&error.message==='DRIVE_USE_WORKSPACE_ACCOUNT'?'/?view=documents&drive=use-workspace':'/?view=documents&drive=source-failed'):code==='ACCOUNT_MISMATCH'?'/auth/development?result=account-mismatch':'/auth/development?result=rejected',origin),303);
      response.cookies.set(pendingCookie,'',{...cookieOptions,sameSite:'lax',maxAge:0});
      response.headers.set('Cache-Control','private, no-store');response.headers.set('Referrer-Policy','no-referrer');return response;
    }
    return new NextResponse('Login ditolak.',{status:400,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
  } finally {store?.close();}
}
