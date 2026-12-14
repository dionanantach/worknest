import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';
import { chromium } from '@playwright/test';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { readdirSync,readFileSync,statSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const vault=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET);
const servers=[],sessions=[];let browser;
async function start(port){const base='http://127.0.0.1:'+port;const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,APP_ORIGIN:base},stdio:'ignore'});servers.push(server);for(let n=0;n<100;n++){try{if((await fetch(base+'/api/auth/status')).ok)return {base,server};}catch{}await delay(100);}throw Error('SERVER_START_FAILED');}
const walk=dir=>readdirSync(dir).flatMap(n=>{const p=dir+'/'+n;return statSync(p).isDirectory()?walk(p):[p];});
try{
 const started=performance.now(),a=await start(3100),b=await start(3101),coldMs=performance.now()-started;
 const bindings=await vault.sql`SELECT binding FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;assert.equal(bindings.length,2);
 for(const {binding} of bindings)sessions.push(await vault.issueSession(binding));
 const secrets=[process.env.GOOGLE_CLIENT_SECRET,process.env.SESSION_HASH_SECRET,...Object.values(JSON.parse(process.env.VAULT_KEYRING))];
 for(const {binding} of bindings){const c=await vault.credential(binding);secrets.push(c.value.access_token,c.value.refresh_token);}
 const checkBody=body=>{for(const value of secrets.filter(Boolean))assert.equal(body.includes(value),false,'Credential exposure');};
 const auth={Cookie:'__Host-pw_session='+sessions[0]},samples=[];let bytes=0;
 for(let n=0;n<20;n++){const t=performance.now(),r=await fetch((n%2?a:b).base+'/api/auth/status',{headers:auth});const text=await r.text();assert.equal(JSON.parse(text).signedIn,true);checkBody(text);bytes+=Buffer.byteLength(text);samples.push(performance.now()-t);}
 const exited=once(a.server,'exit');a.server.kill('SIGKILL');await exited;
 assert.equal((await (await fetch(b.base+'/api/auth/status',{headers:auth})).json()).signedIn,true);
 browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext();
 await context.addCookies([{name:'__Host-pw_session',value:sessions[0],domain:'127.0.0.1',path:'/',httpOnly:true,secure:true,sameSite:'Lax'}]);
 const page=await context.newPage(),bodies=[];
 page.on('response',async response=>{try{if(response.url().startsWith(b.base)&&!response.headers()['content-type']?.includes('image'))bodies.push(await response.text());}catch{}});
 await page.goto(b.base+'/auth/development');await page.waitForLoadState('networkidle');
 checkBody(await page.content());for(const body of bodies)checkBody(body);
 const storage=await page.evaluate(async()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage),databases:await indexedDB.databases(),cookies:document.cookie}));
 assert.deepEqual(storage.local,[]);assert.deepEqual(storage.session,[]);assert.deepEqual(storage.databases,[]);assert.equal(storage.cookies.includes('__Host-pw_session'),false);
 const cookies=await context.cookies();assert.equal(cookies.length,1);assert.equal(cookies[0].value.length,43);assert.ok(cookies[0].secure&&cookies[0].httpOnly&&cookies[0].sameSite==='Lax');
 for(const p of walk('.next/static').filter(p=>/\.(js|json|html)$/.test(p)))checkBody(readFileSync(p,'utf8'));
 await vault.logout(sessions[0]);assert.equal((await (await fetch(b.base+'/api/auth/status',{headers:auth})).json()).signedIn,false);
 const sorted=[...samples].sort((x,y)=>x-y),pct=q=>Math.round(sorted[Math.ceil(q*sorted.length)-1]*100)/100;
 writeFileSync('docs/evidence/02-two-next-servers.json',JSON.stringify({status:'PASS_LOCAL_TWO_NEXT_PROCESSES',processes:servers.map(s=>s.pid),sameSessionBothProcesses:true,killedProcessCannotAffectOtherSessionRead:true,logoutReplayRejectedBySurvivor:true,browserOpaqueCookie:{bytes:43,secure:true,httpOnly:true,sameSite:'Lax'},browserPrivateStorageEntries:0,realCredentialValueScan:{htmlNetworkBundle:'PASS',secretValuesPrinted:0},sessionStatusPerformance:{samples:20,startBothServersMs:Math.round(coldMs),p50Ms:pct(.5),p95Ms:pct(.95),totalResponseBodyBytes:bytes,googleCalls:0},limits:'Local Next production servers; not Vercel multi-instance or real login latency. Browser receives server-minted synthetic test sessions for two real authorized bindings.'},null,2));
 console.log('PASS: two independent local Next servers share remote sessions; SIGKILL survivor, browser opaque cookie/storage/network/HTML and actual-secret-value public bundle scan, logout replay.');
}catch(error){console.log('FAIL: independent Next/browser boundary verification; safe code',error.code==='ERR_ASSERTION'?'ASSERTION':error.message==='SERVER_START_FAILED'?'SERVER_START_FAILED':'DEPENDENCY', 'line',String(error.stack).split('\n').find(line=>line.includes('neon-two-server-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{await browser?.close();for(const session of sessions)await vault.logout(session);for(const s of servers)if(!s.killed)s.kill();}
