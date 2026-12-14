/** Rich notes stay in the existing Sheets text field. Never store or render HTML. */
export type NoteNode={type:string;text?:string;attrs?:Record<string,string|number|boolean|null>;marks?:{type:string}[];content?:NoteNode[]};
export const NOTE_PREFIX='worknest:note:v1\n';
const marks=new Set(['bold','italic','strike','underline','code']);
export function validNoteDocument(value:unknown):value is NoteNode {
 let count=0;
 function check(node:unknown,depth:number,parent:string):boolean{
  if(depth>12||++count>2500||!node||typeof node!=='object'||Array.isArray(node))return false;
  const n=node as NoteNode;
  if(Object.keys(n).some(k=>!['type','text','attrs','marks','content'].includes(k)))return false;
  if(n.type==='text')return ['paragraph','heading','codeBlock'].includes(parent)&&typeof n.text==='string'&&n.text.length>0&&!n.content&&!n.attrs&&(!n.marks||Array.isArray(n.marks)&&n.marks.every(m=>m&&Object.keys(m).length===1&&marks.has(m.type)));
  if(n.type==='hardBreak')return ['paragraph','heading'].includes(parent)&&!n.text&&!n.content&&!n.attrs&&!n.marks;
  const allowed:Record<string,string[]>={doc:['paragraph','heading','blockquote','bulletList','orderedList','taskList','codeBlock'],blockquote:['paragraph','heading','bulletList','orderedList','taskList','blockquote','codeBlock'],bulletList:['listItem'],orderedList:['listItem'],taskList:['taskItem'],listItem:['paragraph','bulletList','orderedList','taskList'],taskItem:['paragraph','bulletList','orderedList','taskList'],paragraph:['text','hardBreak'],heading:['text','hardBreak'],codeBlock:['text']};
  if(!allowed[n.type]||n.type==='doc'&&parent!==''||parent&&!allowed[parent]?.includes(n.type)||n.text!==undefined||n.marks)return false;
  if(n.attrs){const keys=Object.keys(n.attrs);if(n.type==='heading'){if(keys.some(k=>k!=='level')||![1,2,3].includes(Number(n.attrs.level)))return false;}
   else if(n.type==='taskItem'){if(keys.some(k=>k!=='checked')||typeof n.attrs.checked!=='boolean')return false;}
   else if(n.type==='orderedList'){if(keys.some(k=>!['start','type'].includes(k))||n.attrs.type!==undefined&&n.attrs.type!==null||!Number.isSafeInteger(n.attrs.start)||Number(n.attrs.start)<1)return false;}
   else if(n.type==='codeBlock'){if(keys.some(k=>k!=='language')||n.attrs.language!==null)return false;}
   else if(keys.length)return false;}
  if(n.content!==undefined&&!Array.isArray(n.content))return false;
  if(['doc','listItem','taskItem','blockquote','bulletList','orderedList','taskList'].includes(n.type)&&!n.content?.length)return false;
  if(['listItem','taskItem'].includes(n.type)&&n.content?.[0]?.type!=='paragraph')return false;
  return (n.content??[]).every(child=>check(child,depth+1,n.type));
 }
 return check(value,0,'')&&(value as NoteNode).type==='doc';
}
function legacyInline(value:string):NoteNode[]{
 return value.split(/(\*\*[^\n]+?\*\*|\*[^*\n]+\*|~~[^~\n]+~~|`[^`\n]+`)/g).filter(Boolean).map(part=>{
  for(const [mark,type]of [['**','bold'],['*','italic'],['~~','strike'],['`','code']])if(part.startsWith(mark)&&part.endsWith(mark)&&part.length>mark.length*2)return {type:'text',text:part.slice(mark.length,-mark.length),marks:[{type}]};
  return {type:'text',text:part};
 });
}
export function readNoteDocument(value:string):NoteNode{
 if(value.startsWith(NOTE_PREFIX)){try{const doc:unknown=JSON.parse(value.slice(NOTE_PREFIX.length));if(value.length<=10000&&validNoteDocument(doc))return doc;}catch{/* Unrecognized content remains literal, never silently discarded. */}}
 const content:NoteNode[]=[];
 for(const line of value.split('\n')){
  const task=line.match(/^[-*] \[([ xX])\] (.*)$/),bullet=line.match(/^[-*] (.*)$/),ordered=line.match(/^(\d+)\. (.*)$/),heading=line.match(/^(#{1,3}) (.*)$/);
  if(task||bullet||ordered){const type=task?'taskList':ordered?'orderedList':'bulletList',text=task?task[2]:ordered?ordered[2]:bullet![1],item:NoteNode={type:task?'taskItem':'listItem',...(task?{attrs:{checked:task[1].toLowerCase()==='x'}}:{}),content:[{type:'paragraph',content:legacyInline(text)}]};const last=content.at(-1);if(last?.type===type)last.content!.push(item);else content.push({type,...(ordered?{attrs:{start:Number(ordered[1])}}:{}),content:[item]});}
  else if(heading)content.push({type:'heading',attrs:{level:heading[1].length},content:legacyInline(heading[2])});
  else if(line.startsWith('> '))content.push({type:'blockquote',content:[{type:'paragraph',content:legacyInline(line.slice(2))}]});
  else content.push({type:'paragraph',content:legacyInline(line)});
 }
 return {type:'doc',content};
}
export function writeNoteDocument(doc:NoteNode):string{
 if(doc.type==='doc'&&doc.content?.length===1&&doc.content[0].type==='paragraph'&&!doc.content[0].content?.length)return '';
 return NOTE_PREFIX+JSON.stringify(doc);
}
export function notePlainText(value:string):string{
 function text(n:NoteNode):string{return n.type==='text'?n.text??'':n.type==='hardBreak'?'\n':(n.content??[]).map(text).join(['paragraph','heading','codeBlock'].includes(n.type)?'':'\n');}
 return text(readNoteDocument(value));
}
