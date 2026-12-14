'use client';
import {useState} from 'react';
import {DriveFileIcon} from './drive-file-icon';
export function DriveThumbnail({id,mime,source,workspaceKey,available}:{id:string;mime:string;source:string;workspaceKey:string;available:boolean}){
 const [failed,setFailed]=useState(false);
 return <span className='drive-thumbnail' aria-hidden='true'><DriveFileIcon mime={mime}/>{available&&!failed?/* Authenticated same-origin image; never use the public Next image optimizer for private thumbnails. */
 // eslint-disable-next-line @next/next/no-img-element
 <img alt='' loading='lazy' decoding='async' referrerPolicy='no-referrer' src={'/api/documents/thumbnail?'+new URLSearchParams({fileId:id,source,workspaceKey})} onError={()=>setFailed(true)}/>:null}</span>;
}
