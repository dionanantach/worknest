export class PushStore{
 constructor(vault){this.vault=vault;this.sql=vault.sql;}
 async ready(){return !!(await this.sql`SELECT to_regclass('pw_control.push_subscriptions') IS NOT NULL AS ready`)[0]?.ready;}
 async get(binding,hash){return (await this.sql`SELECT version,active,session_hash FROM pw_control.push_subscriptions WHERE binding=${binding} AND endpoint_hash=${hash}`)[0]??null;}
 async mutate(context,input,hash,requestHash,subscription){
  const encrypted=input.action==='enable'?this.vault.seal('push:'+context.binding+':'+hash,subscription):null;
  return (await this.sql`SELECT pw_control.mutate_push(${context.binding},${context.sessionHash},${hash},${encrypted},${input.expectedVersion},${input.action==='enable'},${input.operationId}::uuid,${requestHash}) AS result`)[0].result;
 }
 async active(){return this.sql`SELECT p.* FROM pw_control.push_subscriptions p JOIN pw_control.sessions s ON s.hash=p.session_hash AND s.binding=p.binding JOIN pw_control.credentials c ON c.binding=p.binding JOIN pw_control.bindings b ON b.binding=p.binding WHERE p.active AND c.revoked=false AND s.seen>${Date.now()-86400000} AND s.created>${Date.now()-604800000} AND b.stage='ready' AND b.manual_paused=false AND b.lifecycle_operation IS NULL ORDER BY p.updated_at LIMIT 100`;}
 async allowed(row){return !!(await this.sql`SELECT 1 FROM pw_control.push_subscriptions p JOIN pw_control.sessions s ON s.hash=p.session_hash AND s.binding=p.binding JOIN pw_control.credentials c ON c.binding=p.binding JOIN pw_control.bindings b ON b.binding=p.binding WHERE b.stage='ready' AND NOT b.manual_paused AND b.lifecycle_operation IS NULL AND p.endpoint_hash=${row.endpoint_hash} AND p.binding=${row.binding} AND p.version=${row.version} AND p.active AND NOT c.revoked AND s.seen>${Date.now()-86400000} AND s.created>${Date.now()-604800000}`)[0];}
 async claim(row,eventHash){return (await this.sql`INSERT INTO pw_control.push_deliveries(endpoint_hash,event_hash,stage) SELECT endpoint_hash,${eventHash},'submitted' FROM pw_control.push_subscriptions WHERE endpoint_hash=${row.endpoint_hash} AND version=${row.version} AND active ON CONFLICT DO NOTHING RETURNING event_hash`).length>0;}
 async finish(row,eventHash,stage){await this.sql`UPDATE pw_control.push_deliveries SET stage=${stage} WHERE endpoint_hash=${row.endpoint_hash} AND event_hash=${eventHash}`;}
 async retire(row){await this.sql`UPDATE pw_control.push_subscriptions SET active=false,encrypted=NULL,version=version+1,updated_at=now() WHERE endpoint_hash=${row.endpoint_hash} AND version=${row.version}`;}
}
