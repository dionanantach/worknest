import { createCipheriv,createDecipheriv,createHmac,randomBytes } from 'node:crypto';
import { expireRevocationEnvelopes } from './retention.mjs';
import { NeonControlStore } from './neon-store.mjs';
export class NeonVault {
  constructor(connectionString,keys,activeKey,hashSecret){
    if(!keys[activeKey]||Buffer.from(keys[activeKey],'hex').length!==32||hashSecret.length<32)throw Error('CONFIGURATION');
    this.sql=new NeonControlStore(connectionString).sql;this.keys=keys;this.activeKey=activeKey;this.hashSecret=hashSecret;
  }
  hash(value){return createHmac('sha256',this.hashSecret).update(value).digest('hex');}
  seal(binding,value){
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',Buffer.from(this.keys[this.activeKey],'hex'),iv);
    cipher.setAAD(Buffer.from(binding));
    const ciphertext=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);
    return JSON.stringify({key:this.activeKey,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')});
  }
  open(binding,value){
    const e=JSON.parse(value),key=this.keys[e.key];if(!key)throw Error('KEY_UNAVAILABLE');
    const decipher=createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),Buffer.from(e.iv,'base64'));
    decipher.setAAD(Buffer.from(binding));decipher.setAuthTag(Buffer.from(e.tag,'base64'));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(e.ciphertext,'base64')),decipher.final()]).toString());
  }
  async credential(binding){
    const rows=await this.sql`SELECT revision,revoked,encrypted FROM pw_control.credentials WHERE binding=${binding}`;
    return rows.length&&!rows[0].revoked?{revision:Number(rows[0].revision),value:this.open(binding,rows[0].encrypted)}:null;
  }
  async login(binding,value,{authStartedAt=Date.now()}={}){
    await expireRevocationEnvelopes(this);
    for(let attempt=0;attempt<5;attempt++){
      const prior=await this.sql`SELECT revision,revoked,encrypted FROM pw_control.credentials WHERE binding=${binding}`;
      const revision=prior.length?Number(prior[0].revision):0;
      const previous=prior.length&&!prior[0].revoked?this.open(binding,prior[0].encrypted):null;
      const encrypted=this.seal(binding,{...value,refresh_token:value.refresh_token??previous?.refresh_token});
      const result=await this.sql.transaction([
        this.sql`INSERT INTO pw_control.lanes(binding) VALUES(${'identity:'+binding}) ON CONFLICT DO NOTHING`,
        this.sql`SELECT binding FROM pw_control.lanes WHERE binding=${'identity:'+binding} FOR UPDATE`,
        this.sql`INSERT INTO pw_control.credentials(binding,revision,revoked,encrypted) SELECT ${binding},${revision+1},false,${encrypted}
        WHERE NOT EXISTS(SELECT 1 FROM pw_control.lifecycle_operations l WHERE l.binding=${binding} AND (l.phase NOT IN ('done','partial_done','manual_required') OR extract(epoch FROM l.created_at)*1000>=${authStartedAt}))
        ON CONFLICT(binding) DO UPDATE SET revision=excluded.revision,revoked=false,encrypted=excluded.encrypted WHERE pw_control.credentials.revision=${revision} AND NOT EXISTS(SELECT 1 FROM pw_control.lifecycle_operations l WHERE l.binding=${binding} AND (l.phase NOT IN ('done','partial_done','manual_required') OR extract(epoch FROM l.created_at)*1000>=${authStartedAt}))
        RETURNING revision`]);
      const rows=result[2];if(rows.length)return Number(rows[0].revision);
    }
    throw Error('CREDENTIAL_VERSION_CONFLICT');
  }
  async refreshCommit(binding,expectedRevision,value){
    const previous=await this.credential(binding);if(!previous||previous.revision!==expectedRevision)return false;
    const encrypted=this.seal(binding,{...previous.value,...value,refresh_token:value.refresh_token??previous.value.refresh_token});
    const rows=await this.sql`UPDATE pw_control.credentials SET revision=revision+1,encrypted=${encrypted} WHERE binding=${binding} AND revision=${expectedRevision} AND revoked=false RETURNING revision`;
    return rows.length===1;
  }
  async rotateCredential(binding){
    const current=await this.credential(binding);
    if(!current)return false;
    // CAS also invalidates any refresh started with the old envelope revision.
    return this.refreshCommit(binding,current.revision,current.value);
  }
  async issueSession(binding,now=Date.now(),{authenticatedAt=null}={}){
    const id=randomBytes(32).toString('base64url'),hash=this.hash(id);
    const rows=await this.sql`INSERT INTO pw_control.sessions(hash,binding,created,seen,authenticated_at) SELECT ${hash},${binding},${now},${now},${authenticatedAt}
      WHERE EXISTS(SELECT 1 FROM pw_control.credentials WHERE binding=${binding} AND revoked=false)
      AND NOT EXISTS(SELECT 1 FROM pw_control.lifecycle_operations l WHERE l.binding=${binding} AND l.phase NOT IN ('done','partial_done','manual_required')) RETURNING hash`;
    if(!rows.length)throw Error('SESSION_EXPIRED');return id;
  }
  async authorize(id,now=Date.now()){
    if(typeof id!=='string'||id.length!==43)return null;
    const hash=this.hash(id);
    const rows=await this.sql`UPDATE pw_control.sessions AS s SET seen=${now}
      WHERE hash=${hash} AND created<=${now} AND created>${now-604800000} AND seen>${now-86400000}
      AND EXISTS(SELECT 1 FROM pw_control.credentials c WHERE c.binding=s.binding AND c.revoked=false)
      AND NOT EXISTS(SELECT 1 FROM pw_control.lifecycle_operations l WHERE l.binding=s.binding AND l.phase NOT IN ('done','partial_done','manual_required')) RETURNING binding`;
    return rows[0]?.binding??null;
  }
  async logout(id){await this.sql`DELETE FROM pw_control.sessions WHERE hash=${this.hash(id)}`;}
  async revoke(binding){
    await this.sql.transaction([
      this.sql`UPDATE pw_control.credentials SET revision=revision+1,revoked=true,encrypted=NULL WHERE binding=${binding}`,
      this.sql`DELETE FROM pw_control.sessions WHERE binding=${binding}`,
    ]);
  }
  async revokeIfRevision(binding,revision){
    const rows=await this.sql`WITH revoked AS (
      UPDATE pw_control.credentials SET revision=revision+1,revoked=true,encrypted=NULL
      WHERE binding=${binding} AND revision=${revision} AND revoked=false RETURNING binding
    ), removed AS (DELETE FROM pw_control.sessions WHERE binding IN(SELECT binding FROM revoked)) SELECT binding FROM revoked`;
    return rows.length===1;
  }
  async pending(value,now=Date.now()){
    const id=randomBytes(32).toString('base64url'),hash=this.hash(id),encrypted=this.seal(hash,value);
    await this.sql`INSERT INTO pw_control.oauth_pending(hash,expires,encrypted) VALUES(${hash},${now+600000},${encrypted})`;return id;
  }
  async consumePending(id,now=Date.now()){
    const hash=this.hash(id??''),rows=await this.sql`DELETE FROM pw_control.oauth_pending WHERE hash=${hash} RETURNING expires,encrypted`;
    return rows.length&&Number(rows[0].expires)>now?this.open(hash,rows[0].encrypted):null;
  }
  close(){} // HTTP operations have no persistent process-bound pool to close.
}
