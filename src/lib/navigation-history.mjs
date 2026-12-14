// Private navigation snapshots live only in this document's memory. Browser history
// receives a random pointer, never names, drafts, Google tokens or page cursors.
export function createNavigationHistory(browser,{limit=256}={}){
 const records=new Map(),listeners=new Set();let account=null,pending=null,scheduled=false,base=null;
 const pointer=()=>browser.history.state?.pwNavigation;
 const current=()=>pending??records.get(pointer())??base;
 const emit=()=>{for(const listener of listeners)listener();};
 function fresh(values={}){return {id:browser.crypto.randomUUID(),values,scroll:[browser.scrollX??0,browser.scrollY??0]};}
 function ensure(){if(!current()){base=fresh();records.set(base.id,base);browser.history.replaceState({...browser.history.state,pwNavigation:base.id},'',browser.location.href);}return current();}
 function flush(){scheduled=false;if(!pending)return;const next=pending;pending=null;records.set(next.id,next);base=next;while(records.size>limit)records.delete(records.keys().next().value);browser.history[next.push?'pushState':'replaceState']({...browser.history.state,pwNavigation:next.id},'',next.url??browser.location.href);emit();browser.dispatchEvent(new browser.Event('pw-navigation'));if(next.resetScroll)browser.scrollTo(0,0);}
 function begin(push=false){if(!pending){const old=ensure();old.scroll=[browser.scrollX??0,browser.scrollY??0];pending={...old,id:old.id,values:{...old.values},push:false};}if(push&&!pending.push){pending.id=browser.crypto.randomUUID();pending.push=true;}if(!scheduled){scheduled=true;queueMicrotask(flush);}return pending;}
 return {
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
  initialize(){ensure();},
  read(key,fallback){const values=current()?.values;return values&&Object.hasOwn(values,key)?values[key]:fallback;},
  register(key,fallback){const entry=ensure();if(!Object.hasOwn(entry.values,key))entry.values[key]=fallback;},
  write(key,update,fallback,{push=true}={}){const old=this.read(key,fallback),next=typeof update==='function'?update(old):update;if(Object.is(old,next)||JSON.stringify(old)===JSON.stringify(next))return;begin(push).values[key]=next;},
  step(){begin(true);},
  navigate(view){const url=new URL(browser.location.href);if(url.searchParams.get('view')===view)return;url.searchParams.set('view',view);const next=begin(true);next.url=url.pathname+url.search+url.hash;next.resetScroll=true;},
  restore(){pending=null;base=records.get(pointer())??null;emit();return current()?.scroll;},
  account(next){if(account===next)return;account=next;pending=null;base=null;records.clear();ensure();emit();},
  clear(){account=null;pending=null;base=null;records.clear();ensure();emit();},
  flush,
 };
}
