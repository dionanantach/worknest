import {FileText,Sheet,Presentation,ListChecks,PenTool,ImageIcon,Video,Music,FileArchive,File,Link2} from 'lucide-react';
export function driveFileType(mime:string){
 if(mime==='application/vnd.google-apps.document')return {label:'Google Docs',tone:'docs',icon:FileText};
 if(mime==='application/vnd.google-apps.spreadsheet')return {label:'Google Sheets',tone:'sheets',icon:Sheet};
 if(mime==='application/vnd.google-apps.presentation')return {label:'Google Slides',tone:'slides',icon:Presentation};
 if(mime==='application/vnd.google-apps.form')return {label:'Google Forms',tone:'forms',icon:ListChecks};
 if(mime==='application/vnd.google-apps.drawing')return {label:'Google Drawings',tone:'pdf',icon:PenTool};
 if(mime==='application/vnd.google-apps.shortcut')return {label:'Pintasan Drive',tone:'generic',icon:Link2};
 if(mime==='application/pdf')return {label:'PDF',tone:'pdf',icon:FileText};
 if(mime.includes('spreadsheet')||mime.includes('excel')||mime==='text/csv')return {label:'Spreadsheet',tone:'sheets',icon:Sheet};
 if(mime.includes('presentation')||mime.includes('powerpoint'))return {label:'Presentasi',tone:'slides',icon:Presentation};
 if(mime.includes('word')||mime==='text/plain')return {label:'Dokumen',tone:'docs',icon:FileText};
 if(mime.startsWith('image/'))return {label:'Gambar',tone:'forms',icon:ImageIcon};
 if(mime.startsWith('video/'))return {label:'Video',tone:'pdf',icon:Video};
 if(mime.startsWith('audio/'))return {label:'Audio',tone:'forms',icon:Music};
 if(/zip|compressed|tar|rar/.test(mime))return {label:'Arsip',tone:'slides',icon:FileArchive};
 return {label:'File',tone:'generic',icon:File};
}
export function DriveFileIcon({mime}:{mime:string}){const {icon:Icon,label,tone}=driveFileType(mime);return <span className={'drive-type-icon drive-type-'+tone} role='img' aria-label={label}><Icon size={22} aria-hidden='true'/></span>;}
