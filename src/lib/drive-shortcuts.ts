import type {Snapshot} from '../components/live-workspace';
export type DriveShortcut={source:string;fileId:string;mimeType:string};
export function driveShortcut(snapshot:Snapshot,id:string):DriveShortcut|null{
 const rel=snapshot.Relations.find(r=>!r.deleted_at&&r.source_type==='document'&&r.source_id===id&&r.target_type==='drive_item');
 if(!rel)return null;try{return JSON.parse(String(rel.target_id));}catch{return null;}
}
