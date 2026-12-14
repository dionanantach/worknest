'use client';
import {useState} from 'react';
import {Skeleton} from './skeleton';
export function LoginForm(){const [loading,setLoading]=useState(false);return <form action='/api/auth/login' method='post' onSubmit={()=>setLoading(true)} aria-busy={loading}><button className='primary' disabled={loading}>Masuk dengan Google</button>{loading?<Skeleton kind='login' label='Membuka login Google'/>:null}</form>;}
