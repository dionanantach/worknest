import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { requireCalendar } from '@/server/calendar/service.mjs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);const repo=await requireCalendar(context);return NextResponse.json(await repo.calendars(),{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
