import {Skeleton} from '@/components/skeleton';
import {shellPreferences} from '@/server/workspace/shell.mjs';
export default async function Loading(){const prefs=await shellPreferences();return <div className={`workspace skeleton-shell ${prefs.appearance==='dark'?'dark':prefs.appearance==='system'?'system-theme':''}`}><Skeleton/></div>;}
