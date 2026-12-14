import {NotesSkeleton} from './notes-skeleton';
import {avatarPresets} from '@/config/avatar-presets.mjs';
import type {WorkspaceView} from '@/lib/workspace-navigation';

type View=Exclude<WorkspaceView,'overview'>;
export type TaskSkeletonView='board'|'list';
const items=(count:number)=>Array.from({length:count},(_,index)=>index);
function Lines({count=2}:{count?:number}){return <span className='loading-lines'>{items(count).map(index=><i key={index}/>)}</span>;}
function Heading(){return <div className='panel-heading loading-heading'><Lines/><i className='loading-control'/></div>;}
function Toolbar({count=3}:{count?:number}){return <div className='loading-toolbar'>{items(count).map(index=><i className='loading-control' key={index}/>)}</div>;}
function Rows({count=4}:{count?:number}){return <div className='loading-rows'>{items(count).map(index=><div className='loading-row' key={index}><b/><Lines/></div>)}</div>;}
function Panel({rows=3,className=''}:{rows?:number;className?:string}){return <div className={'panel '+className}><Heading/><Rows count={rows}/></div>;}
function Collection({view}:{view:'Projects'|'Areas'|'Notes'|'DailyLogs'|'QuickLinks'}){
 const notes=view==='Notes',projects=view==='Projects',areas=view==='Areas';
 return <div className={'panel '+(notes?'notes-workspace':'')}>
  {notes||view==='QuickLinks'?<Heading/>:null}<Toolbar count={view==='DailyLogs'||view==='QuickLinks'?3:2}/>
  {notes||projects?<div className='loading-selection'><i/></div>:null}
  <div className={notes?'notes-card-grid':areas||projects?'area-grid '+(projects?'project-grid':''):'collection-grid'}>
   {items(6).map(index=><div className={(notes?'note-card color-card color-'+index%5:areas||projects?'area-card '+(projects?'project-card':''):'collection-card')+' loading-collection-card'} key={index}>
    <div className='loading-card-top'><b/><i/></div><Lines count={notes?4:3}/>
    {areas||projects?<div className='area-metrics'>{items(3).map(metric=><Lines key={metric}/>)}</div>:null}
    {projects?<i className='loading-progress'/>:null}<div className='loading-card-bottom'><i/><i/></div>
   </div>)}
  </div>
 </div>;
}
function Tasks({taskView}:{taskView:TaskSkeletonView}){return <div className='panel task-workspace'>
 <div className='task-unified-toolbar'>{items(4).map(index=><i className='loading-control' key={index}/>)}</div><div className='task-quick-filters'>{items(5).map(index=><i className='loading-chip' key={index}/>)}</div><div className='loading-selection'><i/></div>
 {taskView==='list'?<Rows count={7}/>:<div className='task-board'>{items(4).map(column=><div className='task-board-column' key={column}><header><i className='loading-board-title'/></header><div className='task-board-cards'>{items(3).map(index=><div className='task-board-card' key={index}><Lines count={3}/><div className='loading-card-bottom'><i/><i/></div></div>)}</div></div>)}</div>}
 <div className='loading-selection'><i/></div><i className='loading-control loading-recurring'/>
 </div>;}
export function DriveContentSkeleton({layout='grid'}:{layout?:'grid'|'list'}){return <div className='loading-drive-content'>
 {layout==='grid'?<div className='drive-folder-grid drive-folder-sculpted'>{items(4).map(index=><div className={'drive-folder-card loading-folder color-card color-'+index%5} key={index}><b/><Lines count={2}/><i className='loading-folder-caption'/></div>)}</div>:null}<Rows count={4}/>
 </div>;}
function Documents(){return <div>
 <div className='panel drive-browser'><Heading/><Toolbar count={4}/><Toolbar count={2}/><DriveContentSkeleton/></div>
 <div className='panel document-manager'><Heading/><Toolbar count={3}/><div className='document-card-grid'>{items(3).map(index=><div className='document-file-card loading-document' key={index}><b/><Lines count={3}/></div>)}</div></div>
 </div>;}
export function CalendarContentSkeleton(){return <div className='calendar-schedule'>
 <div className='schedule-main'><div className='schedule-range'><Lines/></div><div className='loading-timeline'>{items(8).map(index=><div className='loading-hour' key={index}><i/><span/></div>)}<div className='loading-event loading-event-first'><Lines/></div><div className='loading-event loading-event-second'><Lines/></div></div></div>
 <div className='schedule-side'><div className='loading-mini-month'><i className='loading-board-title'/><div>{items(35).map(index=><b key={index}/>)}</div></div><Rows count={3}/></div>
 </div>;}
function Calendar(){return <div className='panel calendar-live-panel'><Heading/><Toolbar count={3}/><CalendarContentSkeleton/></div>;}
function Review(){return <div className='review-dashboard'>
 <div className='panel review-toolbar'><Lines count={3}/><Toolbar count={2}/></div>
 <div className='review-metrics'>{items(4).map(index=><div className='review-metric loading-review-metric' key={index}><b/><Lines count={3}/></div>)}</div>
 <div className='review-dashboard-grid'><div className='panel review-rhythm'><Heading/><div className='loading-chart'>{items(7).map(index=><div key={index}><i/><b/></div>)}</div></div><Panel className='review-reflection'/><Panel/><Panel/><Panel className='review-activity-panel' rows={5}/><Panel className='review-library' rows={4}/><Panel className='review-agenda' rows={2}/></div>
 </div>;}
function Settings(){return <div className='panel workspace-settings'><div className='settings-heading'><Lines/><i className='loading-control'/></div><div className='settings-tabs loading-settings-tabs'>{items(4).map(index=><i className='loading-chip' key={index}/>)}</div><Lines/><div className='avatar-picker'><Lines/><div className='avatar-options'>{items(avatarPresets.length+1).map(index=><b className='loading-avatar-option' key={index}/>)}</div></div>{items(2).map(index=><div className='settings-row' key={index}><Lines/><i className='loading-control'/></div>)}</div>;}
function Account(){return <div className='panel settings-body'><Heading/><div className='data-management'><Lines count={3}/><i className='loading-control'/></div><div className='account-lifecycle'>{items(4).map(index=><div className='loading-account-section' key={index}><Lines count={3}/><i className='loading-control'/></div>)}</div></div>;}
export function WorkspaceSkeletonContent({view,taskView='board'}:{view:View;taskView?:TaskSkeletonView}){
 switch(view){
  case 'Tasks':return <Tasks taskView={taskView}/>;
  case 'Notes':return <NotesSkeleton/>;
  case 'Projects':case 'Areas':case 'DailyLogs':case 'QuickLinks':return <Collection view={view}/>;
  case 'documents':return <Documents/>;
  case 'calendar':return <Calendar/>;
  case 'Review':return <Review/>;
  case 'settings':return <Settings/>;
  case 'account':return <Account/>;
  case 'trash':return <div className='panel'><Heading/><Toolbar count={2}/><Rows count={5}/></div>;
  default:{const exhaustive:never=view;return exhaustive;}
 }
}
