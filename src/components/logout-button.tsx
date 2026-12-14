'use client';
import { useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
export function LogoutButton({csrf,primary=false}:{csrf:string;primary?:boolean}){
 const router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function logout(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError('');const body=new FormData(event.currentTarget);try{const response=await fetch('/api/auth/logout',{method:'POST',body});if(!response.ok||!response.redirected)throw Error('LOGOUT_FAILED');if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel('pw-session');channel.postMessage('logout');channel.close();}router.replace('/auth/development');router.refresh();}catch{setError('Logout belum berhasil. Periksa koneksi dan coba kembali.');setBusy(false);}}
 return <form action='/api/auth/logout' method='post' onSubmit={logout}><input type='hidden' name='csrf' value={csrf}/><button className={primary?'primary':'secondary'} disabled={busy}>{busy?'Keluar…':'Logout sesi ini'}</button>{error?<p role='alert'>{error}</p>:null}</form>;
}
