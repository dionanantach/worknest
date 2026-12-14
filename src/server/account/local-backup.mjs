import { existsSync,lstatSync } from 'node:fs';
import { resolve } from 'node:path';
// Scrub only the known, retired development control backup. Never open arbitrary user paths.
export async function scrubLocalControlBackup(binding){
 if(process.env.APP_ENV!=='local')return {present:false};const path=resolve('.local-control/control.sqlite');if(!existsSync(path))return {present:false};
 if(lstatSync(path).isSymbolicLink())throw Error('LOCAL_BACKUP_PATH_INVALID');
 const { DatabaseSync }=await import('node:sqlite'),db=new DatabaseSync(path);try{
  const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
  const lanes=[binding,'workspace:'+binding,'refresh:'+binding,'setup:'+binding];
  const matched=['sessions','setup_bindings','credentials'].some(table=>tables.has(table)&&db.prepare(`SELECT 1 FROM ${table} WHERE binding=? LIMIT 1`).get(binding))||['operations','lanes'].some(table=>tables.has(table)&&db.prepare(`SELECT 1 FROM ${table} WHERE binding IN (?,?,?,?) LIMIT 1`).get(...lanes));
  if(!matched)return {present:true,matched:false};
  if(tables.has('operations')&&db.prepare("SELECT 1 FROM operations WHERE binding IN (?,?,?,?) AND stage<>'terminal' LIMIT 1").get(...lanes))throw Error('LOCAL_BACKUP_PENDING');
  db.exec('PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON; BEGIN IMMEDIATE');
  try{for(const table of ['sessions','setup_bindings','credentials'])if(tables.has(table))db.prepare(`DELETE FROM ${table} WHERE binding=?`).run(binding);
   for(const table of ['operations','lanes'])if(tables.has(table))db.prepare(`DELETE FROM ${table} WHERE binding IN (?,?,?,?)`).run(...lanes);db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
  db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM');return {present:true,matched:true,scrubbed:true};
 }finally{db.close();}
}
