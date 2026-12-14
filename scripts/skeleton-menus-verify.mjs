import ts from 'typescript';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
function compile(path,dependencies={}){const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText)(name=>dependencies[name]??require(name),mod,mod.exports);return mod.exports;}
const content=compile('src/components/workspace-skeleton.tsx',{'@/config/avatar-presets.mjs':require('../src/config/avatar-presets.mjs')}),{Skeleton}=compile('src/components/skeleton.tsx',{'./workspace-skeleton':content});
const css=readFileSync('src/app/globals.css','utf8').replace('@import "tailwindcss";','');
const views={overview:'.today-dashboard',Tasks:'.task-board',Projects:'.project-grid',Areas:'.area-grid',calendar:'.calendar-schedule',documents:'.drive-browser',Notes:'.notes-card-grid',DailyLogs:'.collection-grid',QuickLinks:'.collection-grid',Review:'.review-dashboard',settings:'.workspace-settings',account:'.settings-body'};
const report={status:'RUNNING',scope:'Actual Skeleton rendered in isolated synthetic shell with actual CSS. No account, API, or Google data; not full app load-to-data verification.',cases:[],errors:[]};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage();page.on('pageerror',error=>report.errors.push(error.name));
 const variants=[...Object.keys(views).map(view=>({view})),{view:'Tasks',taskView:'list'},{view:'overview',focusMode:true},{kind:'drive-grid'},{kind:'drive-list'},{kind:'status'},{kind:'page'}];
 for(const width of [1440,1024,768,360,320])for(const dark of [false,true])for(const props of variants){
  const id=props.view??props.kind,name=id+(props.taskView?'-list':props.focusMode?'-focus':'');
  await page.setViewportSize({width,height:1000});const html=renderToStaticMarkup(createElement(Skeleton,{...props,label:'Memuat '+name}));
  await page.setContent(`<html lang="id"><head><title>Skeleton sintetis</title><style>${css}body{font-family:system-ui,sans-serif}</style></head><body><div class="workspace live-workspace ${dark?'dark':''} ${props.focusMode?'focus-mode':''}" data-accent="worknest"><div class="workspace-main"><header class="topbar">Workspace sintetis</header><main class="main-content"><div class="page-heading"><h1>Contoh ${id}</h1></div>${html}<p class="live-message">Status contoh</p><footer class="page-footer"><span>Worknest</span><span>Workspace pribadi</span></footer></main></div></div></body></html>`);
  const m=await page.evaluate(()=>{const s=document.querySelector('.skeleton'),r=s.getBoundingClientRect(),main=document.querySelector('main'),mr=main.getBoundingClientRect(),ms=getComputedStyle(main);return {overflow:document.documentElement.scrollWidth>innerWidth,left:r.left,right:r.right,expectedLeft:mr.left+parseFloat(ms.paddingLeft),expectedRight:mr.right-parseFloat(ms.paddingRight),status:s.getAttribute('role'),busy:s.getAttribute('aria-busy'),hidden:s.querySelector('.skeleton-visual').getAttribute('aria-hidden'),focusable:s.querySelectorAll('button,a,input,select,textarea,[tabindex]').length,animated:[...s.querySelectorAll('i,b')].some(n=>getComputedStyle(n).animationName!=='none'),width:r.width};});
  assert.equal(m.overflow,false,`${name} ${width}: page overflow`);assert.ok(m.width>0);assert.equal(m.focusable,0);assert.equal(m.status,'status');assert.equal(m.busy,'true');assert.equal(m.hidden,'true');assert.equal(m.animated,false);assert.ok(Math.abs(m.left-m.expectedLeft)<1&&Math.abs(m.right-m.expectedRight)<1,`${name}: gutters`);
  if(props.view){assert.ok(await page.locator(props.taskView==='list'?'.loading-rows':views[props.view]).count(),`${name}: missing layout`);assert.equal(await page.locator('.skeleton-heading').count(),0);}
  if(props.view==='Tasks'&&!props.taskView){assert.equal(await page.locator('.task-board-column').count(),4);assert.equal(await page.locator('.task-unified-toolbar > i').count(),4);}
  if(props.view==='overview')assert.equal(await page.locator('.skeleton-kpi').count(),4);
  if(props.view==='Notes'){assert.equal(await page.locator('.note-card.color-card').count(),6);assert.notEqual(await page.locator('.note-card').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');}
  if(props.view==='settings'){assert.equal(await page.locator('.loading-avatar-option').count(),13);assert.equal(await page.locator('.loading-avatar-option').first().evaluate(el=>getComputedStyle(el).borderRadius),'50%');}
  if(props.view==='Review')assert.equal(await page.locator('.review-metric').count(),4);
  if(props.kind==='drive-list')assert.equal(await page.locator('.drive-folder-card').count(),0);
  if(props.view&&[1440,320].includes(width)&&!props.taskView&&!props.focusMode){const axe=await new AxeBuilder({page}).include('.skeleton').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.equal(axe.violations.length,0,JSON.stringify(axe.violations.map(v=>v.id)));}
  if(props.view&&[1440,320].includes(width)&&!props.taskView&&!props.focusMode)await page.screenshot({path:`docs/evidence/screenshots/skeleton-menu-${id}-${dark?'dark':'light'}-${width}.png`,fullPage:true});
  report.cases.push({name,width,dark,...m});
 }
 assert.equal(report.errors.length,0);report.status='PASS';console.log(`PASS ${report.cases.length} actual-component shell cases; all 12 menus, list/board, focus, Drive grid/list, status/route fallback, light/dark, no page overflow, correct gutters, hidden noninteractive decoration and reduced motion; 48 axe scans.`);
}catch(error){report.status='FAIL';report.error=error.message;process.exitCode=1;console.error(error.message);}finally{await browser?.close();writeFileSync('docs/evidence/skeleton-menus-layout.json',JSON.stringify(report,null,2));}
