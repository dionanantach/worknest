import { NextRequest, NextResponse } from 'next/server';
import { checkHost, sessionCookie, vault } from '@/server/auth/development.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest) {
  let store;
  try {checkHost(request);store=vault();const id=request.cookies.get(sessionCookie)?.value;
    const binding=id?await store.authorize(id):null;
    const pointer=binding&&'sql' in store&&store.sql?(await store.sql`SELECT stage,workspace FROM pw_control.bindings WHERE binding=${binding}`)[0]:null;
    const ready=pointer?.stage==='ready';
    return NextResponse.json({signedIn:!!binding,workspaceReady:!!ready,accountKey:pointer?.workspace??null},{headers:{'Cache-Control':'private, no-store'}});
  } catch {return NextResponse.json({code:'DEPENDENCY_UNAVAILABLE'},{status:503,headers:{'Cache-Control':'private, no-store'}});}
  finally {store?.close();}
}
