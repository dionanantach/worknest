'use client';
import {useTranslation} from './language-provider';
import {CalendarDays,ArrowUpRight} from 'lucide-react';
import {humanDate,taskRows} from '@/lib/task-workspace';
import type {Row} from './live-workspace';
export function DueTasks({tasks,today,onEdit,onTasks}:{tasks:Row[];today:string;onEdit:(row:Row)=>void;onTasks:()=>void}){
 const {t,locale}=useTranslation();const rows=taskRows(tasks,{today,status:'active'}).filter(row=>row.due_date) as Row[];return <section className='panel overview-due-panel'><div className='panel-heading'><h2><CalendarDays size={18}/>{t("Tenggat terdekat")}</h2><button className='text-button' onClick={onTasks}>{t("Semua tugas")}<ArrowUpRight size={15}/></button></div><div className='overview-due-list' role='region' aria-label={t("Daftar tenggat terdekat")} tabIndex={0}>{rows.map(row=><button className='overview-due-row' key={row.id} onClick={()=>onEdit(row)}><span><strong>{String(row.title)}</strong><small className={String(row.due_date)<today?'task-date-urgent':'muted'}>{String(row.due_date)<today?'Terlambat · ':''}{humanDate(String(row.due_date),locale)}</small></span><ArrowUpRight size={17}/></button>)}{!rows.length?<p className='muted small'>{t("Tidak ada tenggat atau tugas terlambat.")}</p>:null}</div></section>;}
