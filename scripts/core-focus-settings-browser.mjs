import { chromium,expect } from '@playwright/test';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const v=new NeonVault(process.env.CONTROL_DATABASE_URL,JSON.parse(process.env.VAULT_KEYRING),process.env.VAULT_ACTIVE_KEY_VERSION,process.env.SESSION_HASH_SECRET),sessions=[],check=expect.configure({timeout:20000}),base='http://127.0.0.1:3000';let browser,stage='init';
try{
 const binding=(await v.sql`SELECT binding FROM pw_control.bindings WHERE stage='ready' AND environment='local' ORDER BY binding LIMIT 1`)[0].binding;
 browser=await chromium.launch({channel:'chrome',headless:true});const pages=[];
 for(let n=0;n<2;n++){const session=await v.issueSession(binding);sessions.push(session);const c=await browser.newContext({viewport:{width:1440,height:1000}});await c.addCookies([{name:'__Host-pw_session',value:session,domain:'127.0.0.1',path:'/',httpOnly:true,secure:true,sameSite:'Lax'}]);pages.push(await c.newPage());}
 const [a,b]=pages;await a.goto(base);await check(a.getByRole('button',{name:'Tambah tugas',exact:true})).toBeVisible();
 stage='focus-select';
 while(await a.locator('.focus-row').count()<2){await a.getByRole('button',{name:'Pilih fokus',exact:true}).click();const choice=a.getByRole('dialog').locator('button.focus-option:enabled').first();await check(choice).toBeVisible();const [r]=await Promise.all([a.waitForResponse(r=>r.url().endsWith('/api/workspace/commands')),choice.click()]);assert.equal(r.status(),200);await a.getByRole('button',{name:'Tutup dialog',exact:true}).click();}
 const first=await a.locator('.focus-row > span').first().textContent();stage='focus-keyboard-reorder';await a.getByRole('button',{name:'Turunkan fokus 1',exact:true}).focus();const response=a.waitForResponse(r=>r.url().endsWith('/api/workspace/commands'));await a.keyboard.press('Enter');assert.equal((await response).status(),200);await check(a.locator('.focus-row > span').first()).not.toHaveText(first);
 await a.getByRole('button',{name:'Naikkan fokus 2',exact:true}).focus();const restoreOrder=a.waitForResponse(r=>r.url().endsWith('/api/workspace/commands'));await a.keyboard.press('Enter');assert.equal((await restoreOrder).status(),200);await check(a.locator('.focus-row > span').first()).toHaveText(first);
 stage='settings-save';await a.getByRole('button',{name:'Settings',exact:true}).click();const field=a.getByLabel('Nama workspace',{exact:true}),oldName=await field.inputValue(),testName='Synthetic workspace settings';await field.fill(testName);await a.getByRole('button',{name:'Simpan pengaturan',exact:true}).click();await check(a.locator('.header-start')).toContainText(testName);
 stage='settings-second-device';await b.goto(base);await check(b.locator('.header-start')).toContainText(testName);await a.getByLabel('Nama workspace',{exact:true}).fill(oldName);await a.getByRole('button',{name:'Simpan pengaturan',exact:true}).click();await check(a.locator('.header-start')).toContainText(oldName);
 await a.getByRole('button',{name:'Overview',exact:true}).click();await a.screenshot({path:'docs/evidence/screenshots/03-focus-1440.png'});
 writeFileSync('docs/evidence/03-focus-settings-browser.json',JSON.stringify({status:'PASS_LIVE_FOCUS_SETTINGS_UI',focusSelectionPersisted:true,keyboardDownAndUpCommitted:true,originalOrderRestored:true,workspaceSettingPersistedToSecondDevice:true,originalWorkspaceNameRestored:true,syntheticOnly:true},null,2));console.log('PASS: actual Google focus selection/keyboard reorder and Settings persistence to a second browser; original order/name restored.');
}catch(error){console.log('FAIL: focus/settings browser stage',stage,'safe code',error.code==='ERR_ASSERTION'?'ASSERTION':error.name==='TimeoutError'?'TIMEOUT':'CHECK_FAILED');process.exitCode=1;}
finally{await browser?.close();for(const session of sessions)await v.logout(session);}
