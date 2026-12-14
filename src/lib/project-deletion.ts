import type {Row,Snapshot} from '@/components/live-workspace';
export function projectDeletionData(snapshot:Snapshot,rows:Row[],excludeTasks=false){
 const ids=new Set(rows.map(row=>row.id));
 const tables:('Tasks'|'Notes'|'DailyLogs'|'Documents')[]=excludeTasks?['Notes','DailyLogs','Documents']:['Tasks','Notes','DailyLogs','Documents'];
 return {items:rows.map(row=>({id:row.id,expectedVersion:row.version})),detachReferences:tables.flatMap(table=>snapshot[table].filter(row=>!row.deleted_at&&ids.has(String(row.project_id))).map(row=>({table,id:row.id,expectedVersion:row.version})))};
}
