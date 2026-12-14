'use client';
import {useTranslation} from './language-provider';
import {CircleCheck,CheckCheck,FolderKanban,Files,ArrowUpRight} from 'lucide-react';
import {completedToday} from '@/lib/today-work.mjs';
import type {Row,Snapshot} from './live-workspace';
export function OverviewSummary({snapshot,tasks,onTasks,onProjects,onDocuments,today,timezone}:{snapshot:Snapshot;tasks:Row[];today?:string;timezone?:string;onTasks:()=>void;onProjects:()=>void;onDocuments:()=>void}){
 const {t}=useTranslation();
 const metrics=[{label:t("Tugas aktif"),Icon:CheckCheck,tone:'violet',count:tasks.filter(row=>!row.deleted_at&&!['done','cancelled'].includes(String(row.status))).length,onClick:onTasks},{label:t("Proyek terbuka"),Icon:FolderKanban,tone:'green',count:snapshot.Projects.filter(row=>!row.deleted_at&&!['completed','archived'].includes(String(row.status))).length,onClick:onProjects},{label:t('Referensi tersimpan'),Icon:Files,tone:'blue',count:snapshot.Documents.filter(row=>!row.deleted_at).length,onClick:onDocuments},...(today&&timezone?[{label:t("Selesai hari ini"),Icon:CircleCheck,tone:'peach',count:completedToday(tasks,today,timezone),onClick:onTasks}]:[])];
 return <div className='overview-compact-summary today-colored-kpis' role='group' aria-label={t("Ringkasan workspace")}>{[metrics[0],metrics[1],...metrics.slice(3),metrics[2]].map(({label,Icon,tone,count,onClick})=><button className={'today-kpi today-kpi-'+tone} key={label} onClick={onClick}><span className='today-kpi-top'><span className='today-kpi-icon' aria-hidden='true'><Icon size={23}/></span><ArrowUpRight className='today-kpi-arrow' size={18} aria-hidden='true'/></span><span className='today-kpi-label'>{label}</span><strong>{count}</strong></button>)}</div>;
}
