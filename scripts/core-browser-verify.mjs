import { chromium,expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),sessions=[];let browser,inspectionPage;
const check=expect.configure({timeout:20000});
const base='http://127.0.0.1:3000';let stage='init';
try{
 const bindings=await v.sql`SELECT binding FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding`;assert.equal(bindings.length,2);
 for(const binding of [bindings[0].binding,bindings[0].binding,bindings[1].binding])sessions.push(await v.issueSession(binding));
 browser=await chromium.launch({channel:'chrome',headless:true});const contexts=[];
 for(const session of sessions){const context=await browser.newContext({viewport:{width:1440,height:1000}});await context.addCookies([{name:'__Host-pw_session',value:session,domain:'127.0.0.1',path:'/',httpOnly:true,secure:true,sameSite:'Lax'}]);contexts.push(context);}
 const [a,b,other]=await Promise.all(contexts.map(c=>c.newPage()));inspectionPage=a;const unique='Synthetic UI '+randomUUID().slice(0,8);
 await a.goto(base);await a.getByRole('button',{name:'Tambah tugas',exact:true}).waitFor();
 stage='keyboard-create';await a.getByRole('button',{name:'Tambah tugas',exact:true}).focus();await a.keyboard.press('Enter');
 await a.getByLabel('Judul (wajib)',{exact:true}).fill(unique);await a.getByRole('button',{name:'Simpan ke Sheets',exact:true}).click();await check(a.getByRole('dialog')).toHaveCount(0,{timeout:20000});
 await a.getByRole('button',{name:'Tasks',exact:true}).click();await check(a.locator('button.task-title').filter({hasText:unique})).toBeVisible();
 stage='second-device';await b.goto(base);await b.getByRole('button',{name:'Tasks',exact:true}).click();await check(b.locator('button.task-title').filter({hasText:unique})).toBeVisible({timeout:20000});
 stage='conflict';await a.locator('button.task-title').filter({hasText:unique}).click();await a.getByLabel('Judul (wajib)',{exact:true}).fill(unique+' draft');
 await b.locator('button.task-title').filter({hasText:unique}).click();await b.getByLabel('Judul (wajib)',{exact:true}).fill(unique+' second device');await b.getByRole('button',{name:'Simpan ke Sheets',exact:true}).click();await check(b.getByRole('dialog')).toHaveCount(0,{timeout:20000});
 await a.getByRole('button',{name:'Simpan ke Sheets',exact:true}).click();await check(a.getByRole('button',{name:'Pakai versi terbaru, pertahankan draft'})).toBeVisible({timeout:20000});
 assert.equal(await a.getByLabel('Judul (wajib)',{exact:true}).inputValue(),unique+' draft');await a.screenshot({path:'docs/evidence/screenshots/03-conflict-1440.png'});
 await a.getByRole('button',{name:'Pakai versi terbaru, pertahankan draft'}).click();await a.getByRole('button',{name:'Simpan ke Sheets',exact:true}).click();await check(a.getByRole('dialog')).toHaveCount(0,{timeout:20000});
 stage='complete-reopen';const [completed]=await Promise.all([a.waitForResponse(r=>r.url().endsWith('/api/workspace/commands')),a.getByRole('button',{name:'Selesaikan '+unique+' draft',exact:true}).click()]);assert.equal(completed.status(),200);await check(a.getByRole('status')).toContainText('Tersimpan',{timeout:20000});
 await a.getByLabel('Filter tugas',{exact:true}).selectOption('all');await check(a.getByRole('button',{name:'Buka kembali '+unique+' draft',exact:true})).toHaveAttribute('aria-pressed','true');
 await a.getByRole('button',{name:'Buka kembali '+unique+' draft',exact:true}).click();await check(a.getByRole('button',{name:'Selesaikan '+unique+' draft',exact:true})).toHaveAttribute('aria-pressed','false',{timeout:20000});
 stage='delete-restore';await a.getByRole('button',{name:'Hapus '+unique+' draft',exact:true}).click();await a.getByLabel('Filter tugas',{exact:true}).selectOption('trash');await check(a.locator('.task-row').filter({hasText:unique+' draft'}).getByRole('button',{name:'Pulihkan',exact:true})).toBeVisible({timeout:20000});await a.locator('.task-row').filter({hasText:unique+' draft'}).getByRole('button',{name:'Pulihkan',exact:true}).click();await a.getByLabel('Filter tugas',{exact:true}).selectOption('all');await check(a.locator('button.task-title').filter({hasText:unique+' draft'})).toBeVisible({timeout:20000});
 stage='cross-account';await other.goto(base);await check(other.getByRole('button',{name:'Tambah tugas',exact:true})).toBeVisible();await other.getByRole('button',{name:'Tasks',exact:true}).click();await check(other.locator('button.task-title').filter({hasText:unique})).toHaveCount(0);
 stage='reload';await b.reload();await b.getByRole('button',{name:'Tasks',exact:true}).click();await b.getByLabel('Filter tugas',{exact:true}).selectOption('all');await check(b.locator('button.task-title').filter({hasText:unique+' draft'})).toBeVisible({timeout:20000});
 stage='desktop-axe';const desktop=await new AxeBuilder({page:a}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.equal(desktop.violations.length,0);
 await a.screenshot({path:'docs/evidence/screenshots/03-tasks-1440.png'});
 stage='mobile';await a.setViewportSize({width:360,height:900});await a.getByRole('button',{name:'Buka navigasi'}).click();await a.getByRole('dialog').getByRole('button',{name:'Overview',exact:true}).click();await a.screenshot({path:'docs/evidence/screenshots/03-overview-360.png'});assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 const mobile=await new AxeBuilder({page:a}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.equal(mobile.violations.length,0);
 await a.emulateMedia({reducedMotion:'reduce'});await a.getByRole('button',{name:'Focus Mode',exact:true}).click();await a.keyboard.press('Escape');await check(a.getByRole('button',{name:'Focus Mode',exact:true})).toBeVisible();
 writeFileSync('docs/evidence/03-browser-live.json',JSON.stringify({status:'PASS_REAL_GOOGLE_UI_SUBSET',contexts:3,googleAccounts:2,keyboardCreate:true,secondDevicePersistence:true,staleConflictPreservesDraft:true,explicitConflictResolution:true,completeReopen:true,deleteRestore:true,reloadPersistence:true,crossAccountUiIsolation:true,desktopAxeViolations:desktop.violations.length,mobileAxeViolations:mobile.violations.length,mobileWidth:360,noHorizontalOverflow:true,reducedMotionAndFocusEscape:true,screenshots:['03-conflict-1440.png','03-tasks-1440.png','03-overview-360.png'],credentialsInEvidence:false},null,2));
 console.log('PASS: actual Google UI keyboard-create, second-device persistence/conflict/draft resolution, complete/reopen/delete/restore, separate account, desktop/mobile axe and focus/reduced-motion smoke.');
}catch(error){if(inspectionPage){await inspectionPage.screenshot({path:'docs/evidence/screenshots/03-current-failure.png'});console.log('Safe UI status:',JSON.stringify(await inspectionPage.locator('[role=\"status\"],[role=\"alert\"]').allTextContents()));console.log('Safe heading:',await inspectionPage.locator('h1').textContent());}console.log('FAIL: core browser verification stage',stage,'safe code',error.code==='ERR_ASSERTION'?'ASSERTION':error.name==='TimeoutError'?'TIMEOUT':'CHECK_FAILED','line',String(error.stack).split('\n').find(line=>line.includes('core-browser-verify.mjs:'))?.match(/mjs:(\d+):/)?.[1]??'none');process.exitCode=1;}
finally{await browser?.close();for(const session of sessions)await v.logout(session);}
