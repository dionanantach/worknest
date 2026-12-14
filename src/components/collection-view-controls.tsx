'use client';
import {useTranslation} from './language-provider';
import {LayoutGrid,List,Square} from 'lucide-react';
export type CardSize='small'|'medium'|'large';
export function CardSizeControl({value,onChange,label}:{value:CardSize;onChange:(size:CardSize)=>void;label:string}){
 const {t}=useTranslation();
 const sizes:CardSize[]=['small','medium','large'],names={small:'Kecil',medium:'Sedang',large:'Besar'};
 return <label className='card-size-control'><span className='sr-only'>{label}</span><Square size={14} aria-hidden='true'/><input type='range' min={0} max={2} step={1} aria-label={label} aria-valuetext={t(names[value])} value={sizes.indexOf(value)} onChange={event=>onChange(sizes[Number(event.target.value)])}/><Square size={22} aria-hidden='true'/></label>;
}
export function CollectionViewControls({layout,onLayout,size,onSize,label}:{layout:'grid'|'list';onLayout:(layout:'grid'|'list')=>void;size:CardSize;onSize:(size:CardSize)=>void;label:string}){
 const {t}=useTranslation();
 return <div className='collection-view-controls'><div className='document-layout-switch' role='group' aria-label={t('Tampilan {0}',{0:t(label)})}><button type='button' className={'icon-button '+(layout==='grid'?'document-layout-active':'')} aria-label={t('Tampilan kartu {0}',{0:t(label)})} aria-pressed={layout==='grid'} onClick={()=>onLayout('grid')}><LayoutGrid size={18}/></button><button type='button' className={'icon-button '+(layout==='list'?'document-layout-active':'')} aria-label={t('Tampilan daftar {0}',{0:t(label)})} aria-pressed={layout==='list'} onClick={()=>onLayout('list')}><List size={18}/></button></div>{layout==='grid'?<CardSizeControl label={t('Ukuran kartu {0}',{0:t(label)})} value={size} onChange={onSize}/>:null}</div>;
}
