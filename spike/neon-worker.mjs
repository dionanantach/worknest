import { NeonControlStore } from '../src/server/control/neon-store.mjs';
const store=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
process.on('message',async({sequence,binding,operation,hash})=>{
  try {const claim=await store.claim(binding,operation,hash);process.send?.({sequence,pid:process.pid,status:claim.status});}
  catch {process.send?.({sequence,pid:process.pid,status:'dependency_unavailable'});}
});
