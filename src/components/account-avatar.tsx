import Image from 'next/image';
import { avatarPresets } from '@/config/avatar-presets.mjs';
export function AccountAvatar({name='',avatarId='01-curly'}:{name?:string;avatarId?:string}){
 const initials=name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase('id-ID');
 const preset=avatarPresets.find(p=>p.id===avatarId)??avatarPresets[0];
 return <span className='account-avatar' aria-hidden='true'>{avatarId==='initials'?<span className='account-avatar-initials'>{initials||'W'}</span>:<Image src={preset.src} width={32} height={32} alt=''/>}</span>;
}
