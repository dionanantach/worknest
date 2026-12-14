import 'server-only';
import {cache} from 'react';
import {cookies} from 'next/headers';
import {vault,sessionCookie} from '../auth/development.mjs';
import {DevelopmentGoogleRepository} from '../google/development-repository.mjs';
import {SheetsWorkspaceRepository} from './sheets.mjs';
// React cache is scoped to this server render, never a shared cross-account cache.
export const shellPreferences=cache(async()=>{let store;try{store=vault();const id=(await cookies()).get(sessionCookie)?.value,binding=id?await store.authorize(id):null;if(!binding||!store.sql)return {};const pointer=(await store.sql`SELECT * FROM pw_control.bindings WHERE binding=${binding} AND stage='ready'`)[0];if(!pointer)return {};const result=await new SheetsWorkspaceRepository(new DevelopmentGoogleRepository(store,binding),pointer,binding).readSettings();return Object.fromEntries(result.state.Settings.filter(row=>['locale','appearance','accent_preset','timezone','workspace_name','avatar_id','display_name','task_view'].includes(row.key)).map(row=>[row.key,JSON.parse(row.value_json)]));}catch{return {};}finally{store?.close();}});
