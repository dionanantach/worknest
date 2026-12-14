// Explicit local setup: existing control plane only; never prints key material.
import {generateVAPIDKeys} from 'web-push';
import {mkdirSync,existsSync,writeFileSync,readFileSync,chmodSync} from 'node:fs';
import {NeonControlStore} from '../src/server/control/neon-store.mjs';
if(process.env.APP_ENV!=='local'||process.env.CONTROL_PROVIDER!=='neon-development')throw Error('LOCAL_ONLY');
const store=new NeonControlStore(process.env.CONTROL_DATABASE_URL);let step=0;
try{for(const statement of readFileSync('src/server/control/neon-push.sql','utf8').split('-- STATEMENT').map(s=>s.trim()).filter(Boolean)){step++;await store.sql.query(statement);}
 mkdirSync('.local-control',{recursive:true,mode:0o700});
 if(!existsSync('.local-control/web-push.json'))writeFileSync('.local-control/web-push.json',JSON.stringify({...generateVAPIDKeys(),subject:'https://example.com/worknest-development'}),{mode:0o600,flag:'wx'});
 chmodSync('.local-control/web-push.json',0o600);
 console.log('PASS local Web Push keys and technical control tables ready; no subscriptions or productivity data created.');
}catch(error){console.log('FAIL Web Push setup; secrets withheld.',JSON.stringify({step,code:/^[0-9A-Z]{5}$/.test(error.code??'')?error.code:'DEPENDENCY',position:error.position??null}));process.exitCode=1;}
