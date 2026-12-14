'use client';
import {useNavigationState} from './use-navigation-state';
import type {CardSize} from './collection-view-controls';
/** Same frame, density classes and local view state as the loaded Notes collection. */
export function NotesSkeleton(){
 const [layout]=useNavigationState<'grid'|'list'>('Notes.layout','grid'),[size]=useNavigationState<CardSize>('Notes.cardSize','medium');
 return <div className='productivity-panel notes-workspace loading-notes'><section className='panel'>
  <div className='panel-heading'><i className='loading-notes-heading'/><i className='loading-notes-add'/></div>
  <div className='filter-bar labeled-filters'><div className='search-field loading-note-filter'><i/><b/></div><div className='loading-note-status loading-note-filter'><i/><b/></div><div className='collection-view-controls'><i className='loading-note-view'/>{layout==='grid'?<i className='loading-note-slider'/>:null}</div></div>
  <div className='selection-actions loading-note-selection'><i/></div>
  <div className={'notes-card-grid card-size-'+size+(layout==='list'?' notes-list':'')}>
   {Array.from({length:6},(_,index)=><article className={'note-card color-card color-'+index%5} key={index}>
    <div className='note-card-top'><i className='loading-note-kind'/><i className='loading-note-action'/></div>
    <h3><i className='loading-note-title'/></h3>
    <div className='note-excerpt loading-note-lines'><i/><i/><i/></div>
    <footer className='note-card-footer'><i className='loading-note-date'/><i className='loading-note-action'/></footer>
   </article>)}
  </div>
 </section></div>;
}
