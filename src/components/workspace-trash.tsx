'use client';
import {useRef,useState} from 'react';
import {ArchiveRestore,Trash2,ChevronLeft,ChevronRight} from 'lucide-react';
import type {Command,Snapshot} from './live-workspace';
import {useTranslation} from './language-provider';
import {useNavigationState} from './use-navigation-state';
import {trashEntries,trashTypes,trashLifetime,restoreBlock,type TrashTable} from '@/lib/workspace-trash';

export function WorkspaceTrash({snapshot,disabled,now,timezone,send}:{snapshot:Snapshot;disabled:boolean;now:number;timezone:string;send:(command:Command)=>Promise<boolean>}){
 const {t,locale}=useTranslation();
 const [query,setQuery]=useNavigationState('trash.query','','replace'),[kind,setKind]=useNavigationState('trash.kind','all'),[page,setPage]=useNavigationState('trash.page',1);
 const [feedback,setFeedback]=useState(''),[restoring,setRestoring]=useState(false),lock=useRef(false);
 const entries=trashEntries(snapshot,query,kind),pages=Math.max(1,Math.ceil(entries.length/20)),current=Math.min(page,pages),rows=entries.slice((current-1)*20,current*20);
 const format=(value:number)=>new Intl.DateTimeFormat(locale,{timeZone:timezone,dateStyle:'medium',timeStyle:'short'}).format(value);
 async function restore(table:TrashTable,id:string){
  if(disabled||lock.current)return;
  const row=snapshot[table].find(item=>item.id===id);if(!row)return;
  const reason=restoreBlock(snapshot,table,row,now);if(reason){setFeedback(reason);return;}
  lock.current=true;setRestoring(true);setFeedback('');
  try{const ok=await send({operationId:crypto.randomUUID(),table,action:'restore',id,expectedVersion:row.version,data:{}});setFeedback(ok?'Entri berhasil dipulihkan.':'Pemulihan belum terkonfirmasi. Periksa pesan penyimpanan sebelum mencoba kembali.');}
  finally{lock.current=false;setRestoring(false);}
 }
 return <section className='panel trash-panel' aria-label={t('Sampah workspace')}>
  <div className='trash-summary'><span className='trash-symbol'><Trash2 size={24}/></span><div><h2>{t('Pulihkan data workspace')}</h2><p className='muted'>{t('Entri dapat dipulihkan selama 30 hari sejak dihapus. Setelah itu, pembersihan dapat menghapusnya permanen.')}</p></div></div>
  <p className='muted small'>{t('Sampah ini berisi data workspace. File asli Drive dan event Google Calendar dikelola melalui layanan Google masing-masing.')}</p>
  <details className='trash-help'><summary>{t('Yang perlu diketahui sebelum memulihkan')}</summary><p>{t('Pulihkan area atau proyek induk sebelum entri terkait. Tautan proyek yang dilepas tidak kembali otomatis. Pemulihan tugas mengembalikan subtugas yang ikut dihapus pada operasi yang sama, tetapi tidak mengembalikan slot fokus. Pemulihan referensi dokumen tidak memulihkan file asli Drive.')}</p></details>
  <div className='filter-bar labeled-filters'><label className='search-field'><span>{t('Cari di Sampah')}</span><input value={query} placeholder={t('Cari nama atau judul…')} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label><label><span>{t('Jenis data')}</span><select value={kind} onChange={e=>{setKind(e.target.value);setPage(1);}}><option value='all'>{t('Semua jenis')}</option>{Object.entries(trashTypes).map(([key,label])=><option value={key} key={key}>{t(label)}</option>)}</select></label></div>
  <p className='small muted' role='status'>{entries.length} {t('entri ditemukan')}</p>
  <ul className='trash-list'>{rows.map(({table,row,title})=>{const reason=restoreBlock(snapshot,table,row,now),deleted=Date.parse(String(row.deleted_at)),expires=deleted+trashLifetime;return <li className='trash-entry' key={table+row.id}><div className='trash-entry-copy'><span className='badge'>{t(trashTypes[table])}</span><h3>{title}</h3><p className='small muted'>{t('Dihapus')}: <time dateTime={String(row.deleted_at)}>{format(deleted)}</time><br/>{t('Batas pemulihan')}: <time dateTime={new Date(expires).toISOString()}>{format(expires)}</time></p>{reason?<p className='small' id={'trash-reason-'+row.id}>{t(reason)}</p>:null}</div><button className='secondary' disabled={disabled||restoring||!!reason} aria-label={t('Pulihkan')+' '+title} aria-describedby={reason?'trash-reason-'+row.id:undefined} onClick={()=>void restore(table,row.id)}><ArchiveRestore size={17}/>{t('Pulihkan')}</button></li>;})}</ul>
  {!rows.length?<div className='empty-state'><h3>{t(query||kind!=='all'?'Tidak ada entri yang cocok':'Sampah kosong')}</h3><p>{t(query||kind!=='all'?'Ubah pencarian atau jenis data untuk melihat entri lainnya.':'Entri workspace yang dihapus akan tampil di sini selama masa retensi.')}</p></div>:null}
  {pages>1?<nav className='trash-pagination trash-pagination-compact' aria-label={t('Halaman Sampah')}><button className='icon-button' title={t('Sebelumnya')} aria-label={t('Halaman Sampah sebelumnya')} disabled={current<=1} onClick={()=>setPage(current-1)}><ChevronLeft size={19}/></button><label className='trash-page-picker'><span className='sr-only'>{t('Pilih halaman Sampah')}</span><select value={current} onChange={e=>setPage(Number(e.target.value))}>{Array.from({length:pages},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select><span className='muted' aria-hidden='true'>/ {pages}</span></label><button className='icon-button' title={t('Berikutnya')} aria-label={t('Halaman Sampah berikutnya')} disabled={current>=pages} onClick={()=>setPage(current+1)}><ChevronRight size={19}/></button></nav>:null}
  <p role='status' aria-live='polite'>{t(feedback)}</p>
 </section>;
}
