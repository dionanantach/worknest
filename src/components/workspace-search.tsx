'use client';
import {useTranslation} from './language-provider';
import {notePlainText} from '@/lib/note-document';
import {useEffect,useState,useMemo,useDeferredValue,useRef,useId} from 'react';
import {Search,ArrowUpRight,X} from 'lucide-react';
import {humanDate} from '@/lib/task-workspace';
import type {Snapshot,Row} from './live-workspace';
export type SearchHit={table:'Tasks'|'Projects'|'Areas'|'Notes'|'DailyLogs'|'Documents'|'QuickLinks';row:Row;label:string;context:string};
const types={Tasks:'Tugas',Projects:'Proyek',Areas:'Area',Notes:'Catatan',DailyLogs:'Log harian',Documents:'Dokumen',QuickLinks:'Tautan'};
export function workspaceResults(snapshot:Snapshot,query:string){const q=query.trim().toLocaleLowerCase();if(!q)return [];const hits:SearchHit[]=[];for(const table of Object.keys(types) as SearchHit['table'][])for(const row of snapshot[table]){if(row.deleted_at)continue;const projectId=table==='QuickLinks'?snapshot.Relations.find(rel=>!rel.deleted_at&&rel.source_type==='quick_link'&&rel.source_id===row.id&&rel.target_type==='project')?.target_id:row.project_id,project=snapshot.Projects.find(p=>p.id===projectId&&!p.deleted_at),area=snapshot.Areas.find(a=>a.id===(row.area_id??project?.area_id)&&!a.deleted_at),label=String(row.title??row.name??''),context=[project?.name,area?.name,table==='Tasks'&&row.due_date?humanDate(String(row.due_date)):table==='DailyLogs'&&row.date?humanDate(String(row.date)):null].filter(Boolean).join(' · ');if([label,table==='Notes'?notePlainText(String(row.content??'')):row.content,row.description,row.activity,row.due_date,row.date,context].filter(Boolean).join(' ').toLocaleLowerCase().includes(q))hits.push({table,row,label,context});}return hits.toSorted((a,b)=>Number(b.label.toLocaleLowerCase().startsWith(q))-Number(a.label.toLocaleLowerCase().startsWith(q))||a.label.localeCompare(b.label));}
export function WorkspaceSearch({snapshot,onSelect}:{snapshot:Snapshot;onSelect:(hit:SearchHit)=>void}){
 const {t}=useTranslation();
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[geometry,setGeometry]=useState({barWidth:44,left:12,top:72,width:320});
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null),resultsId=useId();
 function close(restore=false){setOpen(false);setQuery('');if(restore)requestAnimationFrame(()=>trigger.current?.focus());}
 useEffect(()=>{const key=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){event.preventDefault();setQuery('');setOpen(true);requestAnimationFrame(()=>input.current?.focus());}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 useEffect(()=>{
  if(!open)return;
  function measure(){const box=root.current?.getBoundingClientRect();if(!box)return;const width=Math.min(440,window.innerWidth-24);setGeometry({barWidth:Math.min(420,Math.max(44,box.right-12)),left:Math.max(12,Math.min(box.right-width,window.innerWidth-width-12)),top:box.bottom+8,width});}
  measure();const frame=requestAnimationFrame(()=>input.current?.focus());
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node)){setOpen(false);setQuery('');}};
  window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);document.addEventListener('pointerdown',outside);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true);document.removeEventListener('pointerdown',outside);};
 },[open]);
 const deferred=useDeferredValue(query),results=useMemo(()=>workspaceResults(snapshot,deferred),[snapshot,deferred]);
 return <div ref={root} className={'workspace-inline-search '+(open?'search-expanded':'')} onKeyDown={event=>{if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close(true);}if(event.key==='ArrowDown'&&event.target===input.current){event.preventDefault();root.current?.querySelector<HTMLButtonElement>('.workspace-search-result')?.focus();}}} onBlur={event=>{if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget as Node))close();}}>
 <button ref={trigger} className='icon-button workspace-search-trigger' aria-label={t("Cari di workspace")} aria-expanded={open} aria-controls={open&&query.trim()?resultsId:undefined} title={t("Cari di workspace · Ctrl/⌘ K")} onClick={()=>{setQuery('');setOpen(true);requestAnimationFrame(()=>input.current?.focus());}}><Search size={19}/></button>
 <div className='workspace-search-bar' style={{width:open?geometry.barWidth:44}} aria-hidden={!open}>{open?<><Search size={18} aria-hidden='true'/><input ref={input} aria-label='Cari seluruh workspace' aria-controls={open&&query.trim()?resultsId:undefined} placeholder={t("Cari di workspace…")} value={query} maxLength={200} onChange={event=>setQuery(event.target.value)}/><button className='icon-button' aria-label={t("Tutup pencarian")} onClick={()=>close(true)}><X size={18}/></button></>:null}</div>
 {open&&query.trim()?<div id={resultsId} className='workspace-search-dropdown' style={{left:geometry.left,top:geometry.top,width:geometry.width}}><div className='workspace-search-results' role='region' aria-label={t("Hasil pencarian workspace")} tabIndex={0}>{results.slice(0,40).map(hit=><button key={hit.table+hit.row.id} className='workspace-search-result' onClick={()=>{close();onSelect(hit);}}><span className='badge'>{t(types[hit.table])}</span><span><strong>{hit.label}</strong><small>{hit.context||'Tanpa klasifikasi'}</small></span><ArrowUpRight size={17}/></button>)}{!results.length?<p className='muted search-empty'>{t("Tidak ada hasil. Coba kata kunci lain.")}</p>:<p className='muted small' role='status'>{results.length} {t("hasil")}{results.length>40?' · 40 ditampilkan, persempit pencarian':''}</p>}</div></div>:null}
 </div>;
}
