'use client';
import {useTranslation} from './language-provider';
import { useEffect,useState } from 'react';
import { Clock3 } from 'lucide-react';
export function DigitalClock({timeZone}:{timeZone:string}){
 const {t,locale}=useTranslation();
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{const tick=()=>setNow(new Date()),timer=setInterval(tick,1000);window.addEventListener('focus',tick);return()=>{clearInterval(timer);window.removeEventListener('focus',tick);};},[]);
 const parts=new Intl.DateTimeFormat(locale,{timeZone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const text=['hour','minute','second'].map(type=>parts.find(part=>part.type===type)?.value??'00').join(':');
 return <span className='header-clock'><Clock3 size={14} aria-hidden='true'/><time className='digital-clock' suppressHydrationWarning dateTime={now.toISOString()} aria-label={t("Jam workspace ({0}): {1}",{0:String(timeZone),1:String(text)})} title={timeZone}>{text}</time></span>;
}
