'use client';
import {useTranslation} from './language-provider';
import {Check} from 'lucide-react';
import {accentPresets} from '@/config/accent-presets.mjs';
export function AccentPicker({value,onChange,disabled=false}:{value:string;onChange:(value:string)=>void;disabled?:boolean}){
 const {t}=useTranslation();
 return <div className='accent-picker' role='group' aria-label={t("Warna aksen")}>{accentPresets.map(p=><button className='accent-option' type='button' key={p.id} aria-label={p.label} aria-pressed={value===p.id} disabled={disabled} onClick={()=>onChange(p.id)}><span className='accent-color-shape' style={{background:p.swatch}} aria-hidden='true'>{value===p.id?<span className='accent-check'><Check size={14}/></span>:null}</span><span>{p.label}</span></button>)}</div>;
}
