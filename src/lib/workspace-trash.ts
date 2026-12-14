import type {Row,Snapshot} from '../components/live-workspace';
export const trashTypes={Areas:'Area',Projects:'Proyek',Tasks:'Tugas',Subtasks:'Subtugas',Notes:'Catatan',DailyLogs:'Log harian',QuickLinks:'Tautan',Documents:'Referensi dokumen',Reflections:'Refleksi'} as const;
export type TrashTable=keyof typeof trashTypes;
export const trashLifetime=30*86400000;
export function trashEntries(snapshot:Snapshot,query='',kind='all'){
 return (Object.keys(trashTypes) as TrashTable[]).flatMap(table=>kind!=='all'&&kind!==table?[]:snapshot[table].filter(row=>row.deleted_at).map(row=>({table,row,title:String(row.title||row.name||row.date||trashTypes[table])}))).filter(item=>item.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>String(b.row.deleted_at).localeCompare(String(a.row.deleted_at))||a.row.id.localeCompare(b.row.id));
}
export function restoreBlock(snapshot:Snapshot,table:TrashTable,row:Row,now:number){
 const deleted=Date.parse(String(row.deleted_at));
 if(!Number.isFinite(deleted)||now>=deleted+trashLifetime)return 'Masa pemulihan 30 hari telah berakhir.';
 for(const [field,parent,label] of [['area_id','Areas','area'],['project_id','Projects','proyek'],['task_id','Tasks','tugas']] as const){
  if(row[field]&&!snapshot[parent].some(p=>p.id===row[field]&&!p.deleted_at))return `Pulihkan ${label} induk terlebih dahulu. Jika sudah dihapus permanen, entri ini belum dapat dipulihkan.`;
 }
 if(table==='Reflections'&&snapshot.Reflections.some(p=>!p.deleted_at&&p.date===row.date))return 'Tanggal ini sudah memiliki refleksi aktif. Tinjau refleksi tersebut terlebih dahulu.';
 if(table==='Documents'&&row.drive_file_id&&snapshot.Documents.some(p=>!p.deleted_at&&p.drive_file_id===row.drive_file_id))return 'File ini sudah memiliki referensi aktif di workspace.';
 return '';
}
