import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { NeonControlStore } from '../src/server/control/neon-store.mjs';
import { provisionWorkspace } from '../src/server/google/provision.mjs';
import { headers } from '../src/server/schema.ts';
import { setTimeout as delay } from 'node:timers/promises';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),control=new NeonControlStore(process.env.CONTROL_DATABASE_URL);
process.on('message',async({binding,fault})=>{
 let creates=0,system,workspace,initialized=false;
 const prior=(await vault.sql`SELECT workspace FROM pw_control.bindings WHERE binding=${binding}`)[0];workspace=prior?.workspace;
 system=[workspace,1,'personal-workspace','local','date','date',binding,'ready',null,'synthetic-operation'];
 const google={
  async discoverEnvironment(){return fault==='existing-candidate'?[{id:'existing-synthetic'}]:[];},
  async create(role,operation,w){workspace=w;creates++;await delay(100);if(fault===role)throw Error('INJECTED_RESPONSE_LOSS_AFTER_FAKE_COMMIT');return {id:'synthetic-'+role};},
  async request(service,path,options={}){
   if(options.method==='POST'){
    if(fault==='schema')throw Error('INJECTED_SCHEMA_UNKNOWN');
    system=[];for(const request of options.body.requests){const cell=request.updateCells;if(cell?.start.sheetId===100&&cell.start.rowIndex===1)system[cell.start.columnIndex]=Object.values(cell.rows[0].values[0].userEnteredValue??{})[0]??'';}initialized=true;return {};
   }
   if(service==='drive')return {mimeType:'application/vnd.google-apps.spreadsheet',trashed:false,appProperties:{pw_workspace:workspace,pw_role:'database',pw_env:'local'}};
   if(path.includes('?fields=sheets'))return {sheets:initialized?Object.keys(headers).map((title,index)=>({properties:{title,sheetId:100+index}})):[]};
   return {valueRanges:Object.entries(headers).map(([title,cols])=>({values:title==='_System'?[cols,system]:[cols]}))};
  }
 };
 try{const result=await provisionWorkspace(vault,control,google,binding,{afterStep:async name=>{if(fault==='checkpoint:'+name){process.send({pid:process.pid,status:'checkpoint',creates});await new Promise(()=>{});}}});process.send({pid:process.pid,status:result.status,creates});}catch{process.send({pid:process.pid,status:'failed',creates});}
});
