import { neon } from '@neondatabase/serverless';
import { randomBytes, createHash } from 'node:crypto';
const digest=value=>createHash('sha256').update(value).digest('hex');
export class NeonControlStore {
  constructor(connectionString) {
    const url=new URL(connectionString);
    if(url.protocol!=='postgresql:'||!url.hostname.endsWith('.neon.tech')||url.hostname.includes('-ro.')) throw Error('PRIMARY_NEON_ENDPOINT_REQUIRED');
    this.sql=neon(connectionString); // lazy: constructor runs only in server/explicit spike.
  }
  async claim(binding,operation,hash){
    const capability=randomBytes(32).toString('hex');
    const rows=await this.sql`SELECT pw_control.claim(${binding},${operation}::uuid,${hash},${digest(capability)}) AS result`;
    const result=rows[0].result;
    return {...result,...(result.status==='claimed'?{capability}:{})};
  }
  async submitted(binding,operation,capability){
    const rows=await this.sql`SELECT pw_control.submit(${binding},${operation}::uuid,${digest(capability)}) AS ok`;
    if(!rows[0].ok)throw Error('OPERATION_NOT_OWNED');
  }
  // Caller must hold an actual known terminal downstream result, never a timeout/TTL.
  async finishKnownTerminal(binding,operation,capability,{httpStatus=200,resultingVersion=null}={}){
    const rows=await this.sql`SELECT pw_control.finish(${binding},${operation}::uuid,${digest(capability)},${httpStatus},${resultingVersion}) AS ok`;
    if(!rows[0].ok)throw Error('OPERATION_NOT_OWNED');
  }
}
