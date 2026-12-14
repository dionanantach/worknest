import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { NeonVault } from '../src/server/control/neon-vault.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

// Existing synthetic development workspace only. Browser mutations are blocked.
const vault = new NeonVault(process.env.CONTROL_DATABASE_URL, JSON.parse(process.env.VAULT_KEYRING), process.env.VAULT_ACTIVE_KEY_VERSION, process.env.SESSION_HASH_SECRET);
const modules = ['Overview', 'Tasks', 'Projects', 'Areas', 'Calendar', 'Documents', 'Daily Log', 'Notes', 'Quick Links', 'Review', 'Settings', 'Account'];
const auditModules = process.argv.includes('--refinements-only') ? ['Documents', 'Review', 'Areas'] : process.argv.includes('--documents-only') ? ['Documents'] : modules;
const evidence = { status: 'RUNNING', scope: 'read-only local synthetic workspace', matrix: [], interactions: [], violations: [], apiReads: 0, blockedMutations: 0, runtimeErrors: 0 };
let session, browser, stage = 'session';
mkdirSync('docs/evidence/screenshots/ui-design', { recursive: true });

try {
  const binding = JSON.parse(readFileSync('.local-control/06-lifecycle-fixtures.json', 'utf8')).fixtures.find(f => f.calendarGranted).binding;
  session = await vault.issueSession(binding);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  await context.addCookies([{ name: '__Host-pw_session', value: session, domain: '127.0.0.1', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  const page = await context.newPage();
  page.on('pageerror', () => evidence.runtimeErrors++);
  await page.route('**/api/**', route => {
    if (route.request().method() === 'GET') {
      evidence.apiReads++;
      const url = new URL(route.request().url());
      if (url.pathname === '/api/calendar/sources') return route.fulfill({json:{calendars:[{id:'primary',name:'Kalender utama sintetis'}],needsPermission:true}});
      if (url.pathname === '/api/calendar/events' || url.pathname === '/api/workspace/data') {
        const response = await route.fetch(), body = await response.json();
        if (body.events) body.events = [];
        if (body.snapshot?.agenda) body.snapshot.agenda.events = [];
        return route.fulfill({response,json:body});
      }
      return route.continue();
    }
    evidence.blockedMutations++;
    return route.abort();
  });
  await page.goto('http://127.0.0.1:3000');
  await expect(page.getByRole('button', { name: 'Tambah baru', exact: true })).toBeVisible({ timeout: 45000 });
  await expect(page.getByText('Memuat workspace…', { exact: true })).toHaveCount(0);

  async function nav(name) {
    const menu = page.getByRole('button', { name: 'Buka navigasi', exact: true });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button', { name, exact: true }).click();
    if (name === 'Calendar') {
      await expect(page.getByLabel('Tanggal Calendar', { exact: true })).toBeVisible({ timeout: 30000 });
      await expect(page.getByText('Memuat agenda…', { exact: true })).toHaveCount(0);
    }
    if (name === 'Account') await expect(page.getByText('Memeriksa akun…', { exact: false })).toHaveCount(0, { timeout: 15000 });
    await page.evaluate(() => window.scrollTo(0, 0));
  }

  async function capture(name, width, theme) {
    stage = `${name}-${width}-${theme}`;
    await page.locator('.workspace').evaluate((el, dark) => el.classList.toggle('dark', dark), theme === 'dark');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const targets = await page.locator('.workspace').locator('button, a, input, select, summary').evaluateAll(elements => elements.filter(el => {
      const r = el.getBoundingClientRect();
      return r.width && r.height && getComputedStyle(el).visibility !== 'hidden' && !el.classList.contains('skip-link') && el.type !== 'checkbox' && (r.width < 43.9 || r.height < 43.9);
    }).map(el => ({ tag: el.tagName, class: el.className })));
    const axe = await new AxeBuilder({ page }).include('.workspace').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const violations = axe.violations.map(v => ({ id: v.id, impact: v.impact, targets: v.nodes.map(n => n.target) }));
    evidence.matrix.push({ name, width, theme, overflow, undersizedTargets: targets, axeViolations: violations.length });
    if (overflow || targets.length || violations.length) evidence.violations.push({ stage, overflow, targets, violations });
    const mask = name === 'Account' ? [page.locator('.account-lifecycle > p').first()] : [];
    await page.screenshot({ path: `docs/evidence/screenshots/ui-design/${name.replaceAll(' ', '-').toLowerCase()}-${width}-${theme}.png`, mask });
    if (name === 'Review') {
      const details = page.locator('.recap-task-details');
      if (await details.count()) { await expect(details).not.toHaveAttribute('open', ''); await details.locator('summary').click(); await expect(details.locator('li').first()).toBeVisible(); await details.locator('summary').click(); }
    }
    if (name === 'Projects') {
      const geometry = await page.locator('.collection-card .project-progress').evaluateAll(rows => rows.map(row => {
        const bar = row.querySelector('progress'), label = row.querySelector('.progress-percentage');
        const a = bar.getBoundingClientRect(), b = label.getBoundingClientRect();
        return { aligned: Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 1, right: b.left > a.right, percentage: label.textContent === Math.round(bar.value / bar.max * 100) + '%', font: parseFloat(getComputedStyle(label).fontSize) };
      }));
      assert.ok(geometry.length && geometry.every(r => r.aligned && r.right && r.percentage && r.font <= 14));
    }
    console.log('Checked', stage, overflow || targets.length || violations.length ? 'FAIL' : 'PASS');
  }

  if (!process.argv.includes('--interactions-only')) {
  for (const width of [1440, 768, 360]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const name of auditModules) { await nav(name); await capture(name, width, 'light'); }
  }
  // Theme classes are applied only in this browser; no Settings write is made.
  for (const name of auditModules) { await nav(name); await capture(name, 360, 'dark'); }

  }
  stage = 'project-dialog';
  await page.setViewportSize({ width: 1440, height: 1000 });
  await nav('Projects');
  const edit = page.locator('.collection-card .card-actions button').first();
  await edit.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => !!document.activeElement?.closest('dialog'))); }
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  evidence.interactions.push('project edit opens, keyboard stays in dialog, Escape returns focus');

  stage = 'document-dialogs';
  await nav('Documents');
  await page.locator('.document-actions button').nth(1).click();
  await expect(page.getByRole('dialog', { name: 'Edit detail dokumen' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.document-actions button').nth(2).click();
  await expect(page.getByRole('dialog', { name: 'Tautkan dokumen ke tugas' })).toBeVisible();
  await page.keyboard.press('Escape');
  const uploadButton = page.getByRole('button', { name: 'Upload file', exact: true });
  await uploadButton.click();
  await expect(page.getByRole('dialog', { name: 'Upload file', exact: true })).toBeVisible();
  await expect(page.getByLabel('Pilih file contoh', { exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Upload privat ke Drive', exact: true })).toBeDisabled();
  assert.equal((await new AxeBuilder({ page }).include('dialog').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.length, 0);
  await page.screenshot({ path: 'docs/evidence/screenshots/ui-design/upload-dialog.png' });
  await page.keyboard.press('Escape');
  await expect(uploadButton).toBeFocused();
  await page.setViewportSize({ width: 360, height: 1000 });
  await uploadButton.click();
  assert.ok(await page.locator('dialog').evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.equal((await new AxeBuilder({ page }).include('dialog').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.length, 0);
  await page.getByLabel('Pilih file contoh', { exact: true }).setInputFiles({ name: 'ui-audit-synthetic.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic UI file only') });
  await expect(page.getByRole('button', { name: 'Upload privat ke Drive', exact: true })).toBeEnabled();
  await page.keyboard.press('Escape');
  await uploadButton.click();
  await expect(page.getByRole('button', { name: 'Upload privat ke Drive', exact: true })).toBeDisabled();
  await page.screenshot({ path: 'docs/evidence/screenshots/ui-design/upload-dialog-360.png' });
  await page.keyboard.press('Escape');
  // Explicit mock fault, never sent to the upload server or Google.
  evidence.mockUploadFaults = 0;
  await page.route('**/api/documents/upload', route => {
    evidence.mockUploadFaults++;
    return route.fulfill({ status: 503, json: { code: 'FILE_SAVED_LINK_FAILED', linkPending: true, uploadOperationId: 'synthetic-ui-audit-upload' } });
  });
  await uploadButton.click();
  await page.getByLabel('Pilih file contoh', { exact: true }).setInputFiles({ name: 'ui-audit-synthetic.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic UI file only') });
  await page.getByRole('button', { name: 'Upload privat ke Drive', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Coba tautkan file yang sama', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload privat ke Drive', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Coba tautkan file yang sama', exact: true })).toBeInViewport();
  await page.screenshot({ path: 'docs/evidence/screenshots/ui-design/upload-recovery-mock-360.png' });
  assert.equal(evidence.mockUploadFaults, 1);
  await page.setViewportSize({ width: 1440, height: 1000 });
  evidence.interactions.push('document edit, task-link and upload dialogs; mobile dialog fits; cancelled file resets; mocked link failure retains visible recovery and prevents reupload');

  stage = 'focus-search';
  await nav('Overview');
  const picker = page.getByRole('button', { name: 'Pilih fokus', exact: true });
  await picker.click();
  const search = page.getByLabel('Cari tugas untuk fokus', { exact: true });
  await expect(search).toBeFocused();
  assert.ok(await page.locator('.focus-option').count() <= 100);
  await search.fill('NO_MATCH_SYNTHETIC_UI_AUDIT');
  await expect(page.locator('.focus-option')).toHaveCount(0);
  await expect(page.getByText('Tidak ada tugas yang cocok dengan pencarian.', { exact: true })).toBeVisible();
  await search.fill('PERF SYNTHETIC');
  assert.ok(await page.locator('.focus-option').count() > 0);
  await page.screenshot({ path: 'docs/evidence/screenshots/ui-design/focus-search.png' });
  await page.keyboard.press('Escape');
  await expect(picker).toBeFocused();
  evidence.interactions.push('focus search filters, shows empty state, caps results at 100, and restores focus');

  stage = 'focus-mode';
  await page.getByRole('button', { name: 'Focus Mode', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Keluar fokus', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Focus Mode', exact: true })).toBeVisible();
  evidence.interactions.push('focus mode enters and Escape exits');

  stage = 'project-reflow';
  await nav('Projects');
  await page.getByRole('textbox', { name: 'Cari area atau proyek' }).fill('NO_MATCH_SYNTHETIC_UI_AUDIT');
  await expect(page.getByRole('heading', { name: 'Tidak ada proyek pada tampilan ini', exact: true })).toBeVisible();
  // Reflow the populated project view to 360 CSS px equivalent.
  await page.getByRole('textbox', { name: 'Cari area atau proyek' }).fill('');
  await page.setViewportSize({ width: 720, height: 1000 });
  await page.evaluate(() => { document.body.style.zoom = '2'; });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: 'docs/evidence/screenshots/ui-design/projects-zoom200.png' });
  await page.evaluate(() => { document.body.style.zoom = ''; });
  evidence.interactions.push('project cards reflow at 200% CSS zoom without page overflow');

  stage = 'reminders-and-selection';
  await page.getByRole('button', { name: /^Pengingat tugas,/ }).click();
  await expect(page.getByRole('dialog', { name: 'Pengingat tugas', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Gunakan tema (terang|gelap)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Buka akun', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Akun terhubung', exact: true })).toBeVisible();
  for (const moduleName of ['Projects', 'Notes']) {
    await nav(moduleName);
    const selection = page.locator('.selection-actions');
    await selection.locator('summary').click();
    await selection.getByRole('checkbox').first().check();
    await selection.getByRole('button', { name: 'Hapus 1 pilihan', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Pindahkan pilihan ke sampah?', exact: true })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Batal', exact: true }).click();
    await expect(selection.getByRole('checkbox').first()).toBeChecked();
  }
  evidence.interactions.push('reminder dialog, header account/theme controls, Projects/Notes multiselect and deletion confirmation cancellation; no deletion submitted');
  assert.equal(evidence.runtimeErrors, 0);
  assert.equal(evidence.blockedMutations, 0);
  assert.equal(evidence.violations.length, 0);
  evidence.status = 'PASS';
} catch (error) {
  evidence.status = 'FAIL';
  evidence.failedStage = stage;
  evidence.failureType = error.code === 'ERR_ASSERTION' ? 'ASSERTION' : error.name;
  console.log('FAIL', stage, evidence.failureType);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (session) await vault.logout(session);
  writeFileSync(process.argv.includes('--refinements-only') ? 'docs/evidence/ui-design-refinements.json' : process.argv.includes('--documents-only') ? 'docs/evidence/ui-design-documents.json' : process.argv.includes('--interactions-only') ? 'docs/evidence/ui-design-interactions.json' : 'docs/evidence/ui-design-audit.json', JSON.stringify(evidence, null, 2));
}
