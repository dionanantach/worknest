import {PushStore} from './store.mjs';
import {pushConfig} from './config.mjs';
import {dueReminders} from './model.mjs';
import {deliverPush} from './service.mjs';
export async function dispatchReminders(vault,loadState,{now=Date.now(),sender,store=new PushStore(vault)}={}){
 const config=pushConfig(),counts={devices:0,accepted:0,rejected:0,unknown:0,unavailable:0};
 if(!config||!await store.ready())return {...counts,configured:false};
 const rows=await store.active(),byBinding=new Map();
 for(const row of rows){if(!byBinding.has(row.binding))byBinding.set(row.binding,[]);byBinding.get(row.binding).push(row);}
 // Sequential bounded dispatch avoids quota bursts and holds no durable productivity copy.
 for(const [binding,devices] of byBinding){try{
  const state=await loadState(binding),reminders=dueReminders(state,now);counts.devices+=devices.length;
  for(const row of devices){
   const due=reminders.filter(event=>event.at>=Number(row.activated_at));
   // One generic banner per device/tick; receipts mark every included deadline.
   const claimed=[];
   for(const event of due)if(await store.claim(row,event.key))claimed.push(event.key);
   if(claimed.length){const stage=await deliverPush(vault,store,row,claimed[0],config,{sender});for(const key of claimed.slice(1))await store.finish(row,key,stage);counts[stage]++;}
  }
 }catch{counts.unavailable++;}}
 return {...counts,configured:true};
}
