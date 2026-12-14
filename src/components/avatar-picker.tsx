'use client';
import {useTranslation} from './language-provider';
import { avatarPresets } from '@/config/avatar-presets.mjs';
import { AccountAvatar } from './account-avatar';
export function AvatarPicker({name,value,disabled,onChange}:{name:string;value:string;disabled:boolean;onChange:(id:string)=>Promise<boolean>}){
 const {t}=useTranslation();
 return <section className='avatar-picker' aria-label='Pilihan avatar'><h3>{t("Avatar profil")}</h3><p className='muted small'>{t("Pilih avatar Anda. Pilihan tersimpan ke workspace setelah berhasil disimpan.")}</p><div className='avatar-options' role='group' aria-label={t("Pilih avatar")}>{[...avatarPresets,{id:'initials',label:'Inisial nama'}].map(p=><button type='button' key={p.id} className='avatar-option' aria-label={t("Avatar {0}",{0:String(p.label)})} title={p.label} aria-pressed={value===p.id} disabled={disabled} onClick={()=>void onChange(p.id)}><AccountAvatar avatarId={p.id} name={name}/></button>)}</div></section>;
}
