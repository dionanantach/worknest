import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,safeError,privateHeaders } from '@/server/workspace/http.mjs';
import { requireCalendar,registeredEvent } from '@/server/calendar/service.mjs';
import { DomainError } from '@/server/workspace/domain.mjs';
import { publicEvent } from '@/server/calendar/validation.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);const id=request.nextUrl.searchParams.get('eventId');await registeredEvent(context,id);const repo=await requireCalendar(context),event=await repo.get(id);if(event.status==='cancelled')throw new DomainError('EVENT_UNAVAILABLE',404);return NextResponse.json({event:publicEvent(event)},{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
