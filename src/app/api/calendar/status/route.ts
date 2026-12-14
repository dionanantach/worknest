import { NextRequest,NextResponse } from 'next/server';
import { checkHost,sessionCookie,vault } from '@/server/auth/development.mjs';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:NextRequest){let store;try{checkHost(request);store=vault();const id=request.cookies.get(sessionCookie)?.value,binding=id?await store.authorize(id):null;if(!binding)return NextResponse.json({code:'SESSION_EXPIRED'},{status:401,headers});const credential=await store.credential(binding);return NextResponse.json({granted:!!credential?.value.scope?.split(' ').includes('https://www.googleapis.com/auth/calendar.events.owned')},{headers});}catch{return NextResponse.json({code:'DEPENDENCY_UNAVAILABLE'},{status:503,headers});}finally{store?.close();}}
