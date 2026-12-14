'use client';
import {translate,type Locale} from '@/lib/i18n/messages';
import {useTranslation} from './language-provider';
import {useState} from 'react';
import {Copy,ExternalLink} from 'lucide-react';
import {Dialog} from './dialog';
export type AgendaEvent={taskId?:string;id:string;summary:string;description?:string;start:{date?:string;dateTime?:string};end?:{date?:string;dateTime?:string};htmlLink?:string};
function safeLink(value:string){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}}
export function EventCopy({url}:{url:string}){
 const {t}=useTranslation();const [status,setStatus]=useState('');return <span className='event-copy'><button type='button' className='icon-button' aria-label={t("Salin tautan")} title={t("Salin tautan")} onClick={async()=>{try{await navigator.clipboard.writeText(url);setStatus('Tautan disalin.');}catch{setStatus('Belum dapat menyalin. Pilih teks tautan lalu salin manual.');}}}><Copy size={17}/></button><span role='status' className='small'>{t(status)}</span></span>;}
export function EventDescription({text,full=false}:{text:string;full?:boolean}){
 const {t}=useTranslation();
 const [expanded,setExpanded]=useState(false);
 const links=[...new Set((text.match(/https:\/\/[^\s<>"']+/g)??[]).map(link=>link.replace(/[.,;!?]+$/,'')).filter(link=>safeLink(link)))];
 const long=text.length>240||text.split('\n').length>4||links.length>2;
 return <div className='event-description'><p className={'plain-text '+(!full&&!expanded&&long?'event-description-collapsed':'')}>{text}</p>{!full&&long?<button className='text-button' aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?t("Lebih sedikit"):t("Lebih banyak")}</button>:null}{links.length?<div className='event-links'>{links.slice(0,full||expanded?undefined:2).map(link=><div key={link}><a href={safeLink(link)!} target='_blank' rel='noopener noreferrer'>{link}<ExternalLink size={14}/></a><EventCopy url={link}/></div>)}</div>:null}</div>;
}
export function eventTime(event:AgendaEvent,timeZone:string,locale:Locale='id-ID'){return event.start.date?event.start.date+translate(' · sepanjang hari',locale):event.start.dateTime?new Intl.DateTimeFormat(locale,{timeZone,dateStyle:'medium',timeStyle:'short'}).format(new Date(event.start.dateTime)):translate('Waktu belum tersedia',locale);}
export function EventPreview({event,timeZone,onClose}:{event:AgendaEvent;timeZone:string;onClose:()=>void}){
 const {t,locale}=useTranslation();const url=event.htmlLink?safeLink(event.htmlLink):null;return <Dialog title={event.summary} onClose={onClose}><div className='form-body event-preview'><p className='muted'>{eventTime(event,timeZone,locale)} · {timeZone}</p>{event.end?<p className='muted small'>{t("Selesai:")} {event.end.date?new Date(Date.parse(event.end.date+'T00:00:00Z')-86400000).toISOString().slice(0,10):event.end.dateTime?new Intl.DateTimeFormat(locale,{timeZone,dateStyle:'medium',timeStyle:'short'}).format(new Date(event.end.dateTime)):'—'}</p>:null}{event.description?<EventDescription text={event.description} full/>:<p className='muted'>{t("Tidak ada deskripsi.")}</p>}{url?<div className='calendar-event-actions'><a className='secondary' href={url} target='_blank' rel='noopener noreferrer'>{t("Buka di Google Calendar")}<ExternalLink size={17}/></a><EventCopy url={url}/></div>:null}</div></Dialog>;}
