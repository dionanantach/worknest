import { NextRequest,NextResponse } from 'next/server';
import { checkHost,sessionCookie,vault } from '@/server/auth/development.mjs';
import { NeonControlStore } from '@/server/control/neon-store.mjs';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:NextRequest,context:{params:Promise<{id:string}>}){
  let store;
  try{
    checkHost(request);store=vault();const cookie=request.cookies.get(sessionCookie)?.value;
    const binding=cookie?await store.authorize(cookie):null;
    if(!binding)return NextResponse.json({code:'SESSION_EXPIRED'},{status:401,headers});
    const {id}=await context.params;
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return NextResponse.json({code:'UNAVAILABLE'},{status:404,headers});
    if(process.env.CONTROL_PROVIDER!=='neon-development')return NextResponse.json({code:'INTEGRATION_NOT_CONFIGURED'},{status:503,headers});
    const control=new NeonControlStore(process.env.CONTROL_DATABASE_URL!);
    const rows=await control.sql`SELECT stage,http_status,resulting_version FROM pw_control.operations WHERE binding=${'workspace:'+binding} AND operation=${id}::uuid`;
    if(!rows.length)return NextResponse.json({code:'UNAVAILABLE'},{status:404,headers});
    const external=await control.sql`SELECT kind,stage FROM pw_control.external_operations WHERE binding=${binding} AND operation=${id}::uuid`;
    return NextResponse.json({partial:external[0]?.stage==='link_pending'||external[0]?.stage==='event_link_pending',kind:external[0]?.kind,stage:rows[0].stage,httpStatus:rows[0].http_status,resultingVersion:rows[0].resulting_version},{status:rows[0].stage==='terminal'?200:202,headers});
  }catch{return NextResponse.json({code:'DEPENDENCY_UNAVAILABLE'},{status:503,headers});}
  finally{store?.close();}
}
