'use client';
import {useEffect,useRef,useState} from 'react';
import {BellRing} from 'lucide-react';
import {useTranslation} from './language-provider';
type State={ready:boolean;publicKey:string|null;active:boolean;version:number};
const endpointHash=async(endpoint:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint)))).map(b=>b.toString(16).padStart(2,'0')).join('');
export function PushSettings({csrf,workspaceKey,disabled=false}:{csrf:string;workspaceKey:string;disabled?:boolean}){
 const {t}=useTranslation(),[state,setState]=useState<State|null>(null),[support,setSupport]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),intent=useRef<{key:string;body:Record<string,unknown>}|null>(null),lock=useRef(false),device=useRef<{registration:ServiceWorkerRegistration;subscription:PushSubscription|null}|null>(null);
 async function inspect(){const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription(),hash=subscription?await endpointHash(subscription.endpoint):'';const response=await fetch('/api/push'+(hash?'?endpointHash='+hash:''),{cache:'no-store'});if(!response.ok)throw Error();const body=await response.json() as State;device.current={registration,subscription};setState(body);return {registration,subscription,hash,state:body};}
 useEffect(()=>{let cancelled=false;const supported=window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;Promise.resolve().then(()=>{if(!cancelled)setSupport(supported);if(supported)return navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(async reg=>{const sub=await reg.pushManager.getSubscription(),hash=sub?await endpointHash(sub.endpoint):'';const res=await fetch('/api/push'+(hash?'?endpointHash='+hash:''),{cache:'no-store'});if(!res.ok)throw Error();const body=await res.json();if(!cancelled){device.current={registration:reg,subscription:sub};setState(body);}});}).catch(()=>{if(!cancelled)setMessage('Status Web Push belum dapat diperiksa.');});return()=>{cancelled=true;};},[workspaceKey]);
 async function act(action:'enable'|'disable'|'test'){
  if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  try{
   // subscribe itself requests permission, directly in the user gesture before any network await.
   let created:PushSubscription|null=null;
   if(action==='enable'&&!device.current?.subscription){if(!device.current||!state?.publicKey)throw Error();const key=Uint8Array.from(atob(state.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));created=await device.current.registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});}
   const current=await inspect();if(!current.state.ready)throw Error();const sub=created??current.subscription;
   const hash=sub?await endpointHash(sub.endpoint):current.hash;
   const key=action+':'+hash+':'+current.state.version;
   if(intent.current?.key!==key)intent.current={key,body:{action,operationId:crypto.randomUUID(),expectedVersion:current.state.version,...(action==='enable'?{subscription:sub?.toJSON()}:{endpointHash:hash})}};
   const response=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf,'X-Workspace-Key':workspaceKey},body:JSON.stringify(intent.current.body)});await response.json();
   if(response.status===202){setMessage('Hasil pengiriman sedang diperiksa. Jangan kirim ulang.');return;}
   if(!response.ok){intent.current=null;setMessage(response.status===409?'Status perangkat berubah. Muat ulang dan periksa akun yang aktif.':'Notifikasi belum dapat disimpan. Coba periksa koneksi.');return;}
   intent.current=null;
   if(action==='disable'&&sub){await sub.unsubscribe();device.current={registration:current.registration,subscription:null};}
   await inspect();setMessage(action==='test'?'Notifikasi uji diterima layanan push. Periksa perangkat Anda.':action==='enable'?'Web Push aktif pada perangkat ini.':'Web Push dinonaktifkan pada perangkat ini.');
  }catch{setMessage(Notification.permission==='denied'?'Izin notifikasi belum diberikan. Periksa pengaturan browser.':'Status belum dapat dipastikan. Periksa koneksi lalu coba lagi.');}finally{lock.current=false;setBusy(false);}
 }
 return <section className='push-settings' aria-label={t('Notifikasi perangkat')}><h3><BellRing size={18}/>{t('Notifikasi perangkat')}</h3><p>{t('Pengingat tenggat tugas, termasuk saat aplikasi ditutup. Tugas seharian diingatkan pukul 09.00 zona workspace. Judul tugas tidak ditampilkan di lock screen.')}</p>{!support?<p className='muted small'>{t('Gunakan browser yang mendukung Web Push. Di iPhone/iPad, tambahkan Worknest ke Home Screen dahulu.')}</p>:!state?<p className='muted small'>{t('Memeriksa Web Push…')}</p>:!state.ready?<p className='muted small'>{t('Web Push belum dikonfigurasi oleh pengelola.')}</p>:<div className='push-settings-actions'><button type='button' className='secondary' disabled={disabled||busy} onClick={()=>void act(state.active?'disable':'enable')}>{t(state.active?'Nonaktifkan di perangkat ini':'Aktifkan notifikasi')}</button>{state.active?<button type='button' className='text-button' disabled={disabled||busy} onClick={()=>void act('test')}>{t('Kirim notifikasi uji')}</button>:null}</div>}{message?<p className='small' role='status'>{t(message)}</p>:null}<p className='muted small'>{t('Notifikasi berhenti setelah logout atau sesi kedaluwarsa. Pengiriman memerlukan penjadwal server aktif dan mengikuti pengaturan perangkat.')}</p></section>;
}
