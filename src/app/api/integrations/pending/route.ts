import { NextRequest,NextResponse } from 'next/server';
import { workspaceContext,safeError,privateHeaders } from '@/server/workspace/http.mjs';
export const runtime='nodejs';
export async function GET(request:NextRequest){let context;try{context=await workspaceContext(request);const rows=await context.vault.sql`SELECT operation,kind,stage,entity_id FROM pw_control.external_operations WHERE binding=${context.binding} AND stage IN ('link_pending','event_link_pending') ORDER BY created_at DESC LIMIT 20`;return NextResponse.json({operations:rows},{headers:privateHeaders});}catch(error){const safe=safeError(error);return NextResponse.json(safe.body,{status:safe.status,headers:privateHeaders});}finally{context?.vault.close();}}
