import { DomainError } from '../workspace/domain.mjs';
export async function rateLimit(vault,key,{limit=120,windowMs=60000,now=Date.now()}={}){
 const window=Math.floor(now/windowMs)*windowMs,hash=vault.hash('rate:'+key);
 const rows=await vault.sql`INSERT INTO pw_control.rate_buckets(key_hash,window_start,count) VALUES(${hash},${window},1) ON CONFLICT(key_hash,window_start) DO UPDATE SET count=pw_control.rate_buckets.count+1 WHERE pw_control.rate_buckets.count<${limit} RETURNING count`;
 if(!rows.length)throw new DomainError('RATE_LIMITED',429);return {remaining:limit-Number(rows[0].count),resetAt:window+windowMs};
}
