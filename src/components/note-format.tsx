import {Fragment,type ReactNode} from 'react';
import {readNoteDocument,type NoteNode} from '@/lib/note-document';
function render(node:NoteNode,key:number):ReactNode{
 const children=node.content?.map(render);
 switch(node.type){
 case 'text':{let value:ReactNode=node.text;for(const mark of node.marks??[]){if(mark.type==='bold')value=<strong>{value}</strong>;if(mark.type==='italic')value=<em>{value}</em>;if(mark.type==='strike')value=<s>{value}</s>;if(mark.type==='underline')value=<u>{value}</u>;if(mark.type==='code')value=<code>{value}</code>;}return <Fragment key={key}>{value}</Fragment>;}
 case 'doc':return <Fragment key={key}>{children}</Fragment>;
 case 'paragraph':return <p key={key}>{children?.length?children:<br/>}</p>;
 case 'heading':return <h4 key={key}>{children}</h4>;
 case 'bulletList':return <ul key={key}>{children}</ul>;
 case 'orderedList':return <ol start={Number(node.attrs?.start)||1} key={key}>{children}</ol>;
 case 'taskList':return <ul className='note-checklist' key={key}>{children}</ul>;
 case 'taskItem':return <li className='note-static-task' key={key}><span aria-label={node.attrs?.checked?'Selesai':'Belum selesai'}>{node.attrs?.checked?'☑':'☐'}</span><div>{children}</div></li>;
 case 'listItem':return <li key={key}>{children}</li>;
 case 'blockquote':return <blockquote key={key}>{children}</blockquote>;
 case 'codeBlock':return <pre key={key}><code>{children}</code></pre>;
 case 'hardBreak':return <br key={key}/>;
 default:return null;
 }
}
export function NoteFormat({value}:{value:string}){return <div className='note-formatted'>{render(readNoteDocument(value),0)}</div>;}
