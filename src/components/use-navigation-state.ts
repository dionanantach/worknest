'use client';
import {useCallback,useEffect,useState,useSyncExternalStore,type Dispatch,type SetStateAction} from 'react';
import {createNavigationHistory} from '@/lib/navigation-history.mjs';
let store:ReturnType<typeof createNavigationHistory>|undefined;
export function navigationHistory(){return store??=createNavigationHistory(window);}
export function useNavigationState<T>(key:string,initial:T|(()=>T),mode:'push'|'replace'='push'):[T,Dispatch<SetStateAction<T>>]{
 const [value]=useState<T>(()=>typeof initial==='function'?(initial as ()=>T)():initial);
 const subscribe=useCallback((listener:()=>void)=>navigationHistory().subscribe(listener),[]);
 const read=useCallback(()=>navigationHistory().read(key,value) as T,[key,value]);
 const server=useCallback(()=>value,[value]);
 const state=useSyncExternalStore(subscribe,read,server);
 useEffect(()=>{navigationHistory().register(key,value);},[key,value]);
 const set=useCallback<Dispatch<SetStateAction<T>>>(next=>navigationHistory().write(key,next,value,{push:mode==='push'}),[key,value,mode]);
 return [state,set];
}
