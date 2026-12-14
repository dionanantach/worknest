'use client';
import {useTranslation} from './language-provider';
import {useEffect,useState} from 'react';
import {EditorContent,useEditor,useEditorState} from '@tiptap/react';
import {Extension} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {Plugin} from '@tiptap/pm/state';
import {Fragment,Slice} from '@tiptap/pm/model';
import {Bold,Italic,Underline,Strikethrough,Heading2,List,ListOrdered,ListChecks,Quote,Code,Undo2,Redo2,RemoveFormatting} from 'lucide-react';
import {readNoteDocument,writeNoteDocument,validNoteDocument,type NoteNode} from '@/lib/note-document';

export function NoteTextEditor({value,onChange,disabled}:{value:string;onChange:(value:string)=>void;disabled:boolean}){
 const {t}=useTranslation();
 const [message,setMessage]=useState('');
 const editor=useEditor({
  immediatelyRender:false,shouldRerenderOnTransaction:false,
  extensions:[StarterKit.configure({link:false,horizontalRule:false,heading:{levels:[1,2,3]}}),TaskList,TaskItem.configure({nested:true, a11y:{checkboxLabel:(_node,checked)=>checked?'Tandai belum selesai':'Tandai selesai'}}),Extension.create({name:'noteLimits',addProseMirrorPlugins(){return [new Plugin({filterTransaction(transaction){if(!transaction.docChanged)return true;const doc=transaction.doc.toJSON() as NoteNode,allowed=validNoteDocument(doc)&&writeNoteDocument(doc).length<=10000;if(!allowed)queueMicrotask(()=>setMessage('Catatan penuh. Kurangi isi atau format sebelum melanjutkan.'));return allowed;}})];}})],
  content:readNoteDocument(value),editable:!disabled,
  editorProps:{attributes:{role:'textbox','aria-label':t("Isi catatan"),'aria-multiline':'true',class:'note-rich-content note-formatted',tabindex:'0'},handlePaste(view,event){const clipboard=event.clipboardData;if(!clipboard)return false;const text=clipboard.getData('text/plain');if(!text)return true;event.preventDefault();if(view.state.selection.$from.parent.type.name==='codeBlock')view.dispatch(view.state.tr.insertText(text));else {const nodes=text.replace(/\r\n?/g,'\n').split('\n').map(line=>view.state.schema.nodes.paragraph.create(null,line?view.state.schema.text(line):undefined));view.dispatch(view.state.tr.replaceSelection(new Slice(Fragment.fromArray(nodes),1,1)).scrollIntoView());}return true;}},
  onUpdate:({editor})=>{setMessage('');onChange(writeNoteDocument(editor.getJSON() as NoteNode));},
 });
 useEffect(()=>{if(editor&&editor.isEditable===disabled)editor.setEditable(!disabled);},[editor,disabled]);
 useEffect(()=>{if(editor&&writeNoteDocument(editor.getJSON() as NoteNode)!==value)editor.commands.setContent(readNoteDocument(value),{emitUpdate:false});},[editor,value]);
 const state=useEditorState({editor,selector:({editor})=>({bold:editor?.isActive('bold')??false,italic:editor?.isActive('italic')??false,underline:editor?.isActive('underline')??false,strike:editor?.isActive('strike')??false,heading:editor?.isActive('heading')??false,bullet:editor?.isActive('bulletList')??false,ordered:editor?.isActive('orderedList')??false,task:editor?.isActive('taskList')??false,quote:editor?.isActive('blockquote')??false,code:editor?.isActive('code')??false,undo:editor?.can().undo()??false,redo:editor?.can().redo()??false})});
 const tools=[
  {label:'Tebal',Icon:Bold,active:state?.bold,run:()=>editor?.chain().focus().toggleBold().run()},
  {label:'Miring',Icon:Italic,active:state?.italic,run:()=>editor?.chain().focus().toggleItalic().run()},
  {label:'Garis bawah',Icon:Underline,active:state?.underline,run:()=>editor?.chain().focus().toggleUnderline().run()},
  {label:'Coret',Icon:Strikethrough,active:state?.strike,run:()=>editor?.chain().focus().toggleStrike().run()},
  {label:'Judul bagian',Icon:Heading2,active:state?.heading,run:()=>editor?.chain().focus().toggleHeading({level:2}).run()},
  {label:'Daftar poin',Icon:List,active:state?.bullet,run:()=>editor?.chain().focus().toggleBulletList().run()},
  {label:'Daftar nomor',Icon:ListOrdered,active:state?.ordered,run:()=>editor?.chain().focus().toggleOrderedList().run()},
  {label:'Checklist',Icon:ListChecks,active:state?.task,run:()=>editor?.chain().focus().toggleTaskList().run()},
  {label:'Kutipan',Icon:Quote,active:state?.quote,run:()=>editor?.chain().focus().toggleBlockquote().run()},
  {label:'Kode',Icon:Code,active:state?.code,run:()=>editor?.chain().focus().toggleCode().run()},
 ];
 return <div className='note-text-editor'><div className='note-format-toolbar' role='group' aria-label={t("Format teks catatan")}>{tools.map(tool=><button key={tool.label} type='button' className='icon-button' aria-label={tool.label} aria-pressed={!!tool.active} title={tool.label} disabled={disabled||!editor} onMouseDown={e=>e.preventDefault()} onClick={tool.run}><tool.Icon size={18}/></button>)}<span className='note-toolbar-divider' aria-hidden='true'/><button type='button' className='icon-button' aria-label={t("Hapus format")} title={t("Hapus format")} disabled={disabled||!editor} onMouseDown={e=>e.preventDefault()} onClick={()=>editor?.chain().focus().unsetAllMarks().clearNodes().run()}><RemoveFormatting size={18}/></button><button type='button' className='icon-button' aria-label='Urungkan' title={t("Urungkan (Ctrl/⌘ Z)")} disabled={disabled||!state?.undo} onMouseDown={e=>e.preventDefault()} onClick={()=>editor?.chain().focus().undo().run()}><Undo2 size={18}/></button><button type='button' className='icon-button' aria-label='Ulangi' title={t("Ulangi (Ctrl/⌘ Shift Z)")} disabled={disabled||!state?.redo} onMouseDown={e=>e.preventDefault()} onClick={()=>editor?.chain().focus().redo().run()}><Redo2 size={18}/></button></div><EditorContent editor={editor}/><span role='status' className='small'>{t(message)}</span></div>;
}
