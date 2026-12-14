import {rateLimit} from '../control/rate-limit.mjs';
import {validateUuid} from '../schema.ts';
import {DomainError} from '../workspace/domain.mjs';
import {fingerprint,validSubscription,reminderPayload} from './model.mjs';
import {pushConfig} from './config.mjs';
import {PushStore} from './store.mjs';
import * as webpush from 'web-push';
export async function pushState(context,endpointHash){
 const store=new PushStore(context.vault),config=pushConfig(),ready=!!config&&await store.ready();
 if(endpointHash&&!/^[a-f0-9]{64}$/.test(endpointHash))throw new DomainError('VALIDATION',400);
 const row=ready&&endpointHash?await store.get(context.binding,endpointHash):null;
 return {ready,publicKey:ready?config.publicKey:null,version:row?.version??0,active:row?.active===true&&row.session_hash===context.sessionHash};
}
export async function mutatePush(context,input){
 if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['action','subscription','endpointHash','operationId','expectedVersion'].includes(k))||!['enable','disable','test'].includes(input.action)||!validateUuid(input.operationId)||!Number.isInteger(input.expectedVersion)||input.expectedVersion<0)throw new DomainError('VALIDATION',400);
 const config=pushConfig(),store=new PushStore(context.vault);if(!config||!await store.ready())throw new DomainError('PUSH_NOT_CONFIGURED',503);
 const subscription=input.action==='enable'?validSubscription(input.subscription):null;
 const hash=subscription?fingerprint(subscription.endpoint):input.endpointHash;
 if(typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash))throw new DomainError('VALIDATION',400);
 if(input.action!=='test')return store.mutate(context,input,hash,fingerprint(JSON.stringify({action:input.action,hash,expectedVersion:input.expectedVersion,subscription})),subscription);
 await rateLimit(context.vault,context.binding+':push-test',{limit:3});
 const row=(await store.active()).find(row=>row.endpoint_hash===hash&&row.binding===context.binding&&row.session_hash===context.sessionHash);
 if(!row||Number(row.version)!==input.expectedVersion)throw new DomainError('PUSH_DEVICE_CHANGED',409);
 const eventHash=fingerprint('test:'+input.operationId);
 if(!await store.claim(row,eventHash))return {status:202,code:'PUSH_DELIVERY_CHECKING'};
 const result=await deliverPush(context.vault,store,row,eventHash,config,{payload:JSON.stringify({kind:'test'})});
 return {status:result==='accepted'?200:result==='rejected'?409:202,delivery:result};
}
export async function deliverPush(vault,store,row,eventHash,config,{sender=webpush.sendNotification.bind(webpush),payload=reminderPayload}={}){
 let stage='unknown';
 try{
  if(!await store.allowed(row)){await store.finish(row,eventHash,'rejected');return 'rejected';}
  const subscription=validSubscription(vault.open('push:'+row.binding+':'+row.endpoint_hash,row.encrypted));
  await sender(subscription,payload,{vapidDetails:{subject:config.subject,publicKey:config.publicKey,privateKey:config.privateKey},TTL:900,urgency:'normal',timeout:10000});stage='accepted';
 }catch(error){if([400,401,403,404,410,413,429].includes(error.statusCode)){stage='rejected';if([404,410].includes(error.statusCode))await store.retire(row);}}
 // Ambiguous delivery stays unknown; never retry this delivery key automatically.
 await store.finish(row,eventHash,stage);return stage;
}
