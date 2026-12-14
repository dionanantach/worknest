import english from './en.json';
export type Locale='id-ID'|'en-US';
export const normalizeLocale=(value:unknown):Locale=>value==='en-US'?'en-US':'id-ID';
export function translate(source:string,locale:Locale,values:Record<string,string|number>={}){
 const messages:Record<string,string>=english;
 const translated=locale==='en-US'?(messages[source]??source):source;
 return translated.replace(/\{(\d+)\}/g,(token,key)=>Object.hasOwn(values,key)?String(values[key]):token);
}
