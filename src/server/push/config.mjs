import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
export function pushConfig(){
 let config={publicKey:process.env.WEB_PUSH_PUBLIC_KEY,privateKey:process.env.WEB_PUSH_PRIVATE_KEY,subject:process.env.WEB_PUSH_SUBJECT};
 if(!config.publicKey&&process.env.APP_ENV==='local')try{config=JSON.parse(readFileSync(resolve('.local-control/web-push.json'),'utf8'));}catch{}
 if(!/^[A-Za-z0-9_-]{87}$/.test(config.publicKey??'')||!/^[A-Za-z0-9_-]{43}$/.test(config.privateKey??'')||!/^https:\/\/[^\s]+$|^mailto:[^\s@]+@[^\s@]+$/.test(config.subject??''))return null;
 return config;
}
