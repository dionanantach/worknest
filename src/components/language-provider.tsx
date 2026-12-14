'use client';
import {createContext,useContext,useEffect,type ReactNode} from 'react';
import {translate,normalizeLocale,type Locale} from '@/lib/i18n/messages';
const LanguageContext=createContext<Locale>('id-ID');
export function LanguageProvider({locale,children}:{locale:unknown;children:ReactNode}){
 const language=normalizeLocale(locale);
 useEffect(()=>{document.documentElement.lang=language==='en-US'?'en':'id';},[language]);
 return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}
export function useTranslation(){const locale=useContext(LanguageContext);return {locale,t:(source:string,values:Record<string,string|number>={})=>translate(source,locale,values)};}
