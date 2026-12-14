import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";

async function navigate(page: Page, label: string) {
  if (await page.getByRole("button", { name: "Buka navigasi", exact: true }).isVisible()) await page.getByRole("button", { name: "Buka navigasi", exact: true }).click();
  await page.getByRole("button", { name: label, exact: true }).click();
}
test("demo task validation, optional fields, editing, completion, reset", async ({ page }) => {
  const external: string[] = [];
  page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1:3000")) external.push(request.url()); });
  await page.goto("/demo");
  await page.getByRole("button", { name: "Tambah tugas", exact: true }).click();
  await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Isi judul");
  await page.getByLabel("Judul tugas (wajib)", { exact: true }).fill("Latihan sintetis tanpa klasifikasi");
  await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
  await navigate(page, "Tasks");
  await page.getByLabel("Cari judul tugas").fill("Latihan sintetis");
  await page.getByRole("button", { name: "Latihan sintetis tanpa klasifikasi Tanpa proyek" }).click();
  await page.getByLabel("Judul tugas (wajib)", { exact: true }).fill("Latihan sintetis diperbarui");
  await page.getByLabel("Tenggat (opsional)", { exact: true }).fill("2026-12-02");
  await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
  await expect(page.locator(".task-row").filter({ hasText: "Latihan sintetis diperbarui" })).toContainText("2 Des");
  await page.getByRole("button", { name: "Selesaikan Latihan sintetis diperbarui", exact: true }).click();
  await expect(page.locator(".live-message")).toContainText("Tugas selesai di demo");
  await page.getByLabel("Filter status").selectOption("done");
  await expect(page.getByRole("button", { name: "Buka kembali Latihan sintetis diperbarui", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Latihan sintetis diperbarui", { exact: true })).toHaveCount(0);
  expect(external).toEqual([]);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

test("three focus slots include done and support keyboard reorder", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Pilih fokus 3" }).click();
  await page.getByRole("button", { name: "Susun rencana minggu ini Selesai" }).click();
  await expect(page.getByRole("button", { name: "Jalan sore di taman Belum mulai", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Selesai memilih" }).click();
  await expect(page.getByText("3/3 slot", { exact: true })).toBeVisible();
  const up = page.getByRole("button", { name: "Naikkan Susun rencana minggu ini", exact: true });
  await up.focus(); await page.keyboard.press("Enter");
  await expect(page.locator(".focus-row").nth(1)).toContainText("Susun rencana minggu ini");
  await page.getByRole("button", { name: "Hapus fokus Susun rencana minggu ini", exact: true }).click();
  await expect(page.getByText("2/3 slot", { exact: true })).toBeVisible();
});

test("dialog traps keyboard, Escape returns focus, focus mode exits", async ({ page }) => {
  await page.goto("/demo");
  const opener = page.getByRole("button", { name: "Tambah tugas", exact: true });
  await opener.click();
  await expect(page.getByLabel("Judul tugas (wajib)", { exact: true })).toBeFocused();
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBeTruthy();
  }
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await page.getByRole("button", { name: "Focus Mode", exact: true }).click();
  await expect(page.getByRole("button", { name: "Keluar fokus" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Focus Mode", exact: true })).toBeVisible();
});

test("documents URL validation, safe plaintext notes, reflection and state gallery", async ({ page }) => {
  await page.goto("/demo");
  await navigate(page, "Documents");
  await page.getByRole("button", { name: "Tambah tautan", exact: true }).click();
  await page.getByLabel("Judul (wajib)").fill("Dokumen sintetis");
  await page.getByLabel("URL HTTPS").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toContainText("HTTPS");
  await page.getByLabel("URL HTTPS").fill("https://example.com/sintetis");
  await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dokumen sintetis", exact: true })).toBeVisible();
  await navigate(page, "Notes");
  await page.getByRole("button", { name: "Tambah catatan", exact: true }).click();
  await page.getByLabel("Judul (wajib)").fill("Teks literal");
  await page.getByLabel("Isi / keterangan").fill('<script>alert("contoh")</script>');
  await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
  await expect(page.getByText('<script>alert("contoh")</script>', { exact: true })).toBeVisible();
  await navigate(page, "Review");
  await page.getByRole("button", { name: "Simpan refleksi demo" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("minimal satu");
  await page.getByLabel("Apa yang berjalan baik?").fill("Menyelesaikan latihan contoh.");
  await page.getByRole("button", { name: "Simpan refleksi demo" }).click();
  await expect(page.locator(".live-message")).toContainText("Refleksi diperbarui di demo");
  for (const state of ["loading", "empty", "error", "permission", "pending", "conflict", "offline"]) {
    await page.getByLabel("Pratinjau state").selectOption(state);
    await expect(page.locator("main .panel")).toBeVisible();
  }
});

test("visual matrix, no overflow, AA tokens, axe, reduced motion and 200% reflow", async ({ page }) => {
  test.setTimeout(120000);
  fs.mkdirSync("docs/evidence/screenshots", { recursive: true });
  const contrastResults: unknown[] = [];
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/demo");
    await expect(page.locator("main > div").filter({ has: page.locator(".stat-grid") })).toHaveCSS("opacity", "1");
    for (const mode of ["light", "dark"]) {
      if (mode === "dark") await page.getByRole("button", { name: "Gunakan tema gelap" }).click();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await page.screenshot({ path: `docs/evidence/screenshots/01-overview-${width}-${mode}.png`, fullPage: true });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))).toEqual([]);
    }
    await navigate(page, "Tasks");
    await page.screenshot({ path: `docs/evidence/screenshots/01-tasks-${width}.png`, fullPage: true });
    await page.getByRole("button", { name: "Tambah tugas", exact: true }).click();
    await page.getByRole("button", { name: "Terapkan di demo", exact: true }).click();
    await page.screenshot({ path: `docs/evidence/screenshots/01-form-error-${width}.png`, fullPage: true });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByLabel("Pratinjau state").selectOption("conflict");
    await page.screenshot({ path: `docs/evidence/screenshots/01-conflict-${width}.png`, fullPage: true });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await navigate(page, "Settings");
  for (const mode of ["Terang", "Gelap"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    for (const accent of ["Terracotta", "Forest", "Blue"]) {
      await page.getByRole("button", { name: accent, exact: true }).click();
      const ratios = await page.locator(".workspace").evaluate(el => {
        const s = getComputedStyle(el);
        const lum = (hex: string) => { const raw = hex.trim().replace("#", ""); const c = (raw.length === 3 ? [...raw].map(c => c + c).join("") : raw).match(/../g)!.map(n => parseInt(n, 16) / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
        const ratio = (a: string, b: string) => { const x = lum(s.getPropertyValue(a)), y = lum(s.getPropertyValue(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        return { text: ratio("--text", "--surface"), muted: ratio("--text-muted", "--surface"), accent: ratio("--accent", "--surface"), onAccent: ratio("--on-accent", "--accent"), control: ratio("--control-border", "--surface"), focus: ratio("--focus", "--surface") };
      });
      contrastResults.push({ mode, accent, ratios });
      expect(Math.min(ratios.text, ratios.muted, ratios.accent, ratios.onAccent)).toBeGreaterThanOrEqual(4.5);
      expect(Math.min(ratios.control, ratios.focus)).toBeGreaterThanOrEqual(3);
    }
  }
  fs.writeFileSync("docs/evidence/01-contrast.json", JSON.stringify(contrastResults, null, 2));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await navigate(page, "Overview");
  await page.waitForTimeout(250);
  expect(await page.locator("main > div").filter({has: page.locator(".stat-grid")}).evaluate(el => getComputedStyle(el).transform)).toBe("none");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
  await page.screenshot({ path: "docs/evidence/screenshots/01-reduced-motion.png", fullPage: true });
  // At 200% browser zoom a 720px window has 360 CSS pixels. Also magnify text for reflow.
  await page.setViewportSize({ width: 720, height: 1000 });
  await page.addStyleTag({ content: "body { zoom: 2; } .topbar, .main-content { max-width: 100%; }" });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({ path: "docs/evidence/screenshots/01-reflow-200.png", fullPage: true });
});

test("mobile drawer, 44px targets, semantic reading and native skip link", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/demo");
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBeTruthy();
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Buka navigasi" })).toBeFocused();
  const undersized = await page.locator(".workspace").locator("button, a, input, select").evaluateAll(elements => elements.filter(el => {
    const r = el.getBoundingClientRect(); return r.width && r.height && getComputedStyle(el).visibility !== "hidden" && !el.classList.contains("skip-link") && (r.width < 43.9 || r.height < 43.9);
  }).map(el => el.outerHTML));
  expect(undersized).toEqual([]);
  const semantics = await page.locator("main").ariaSnapshot();
  expect(semantics).toContain('heading "Selamat pagi, teman."');
  expect(semantics).toContain('button "Selesaikan fokus Baca satu bab buku pilihan"');
  fs.writeFileSync("docs/evidence/01-accessibility-tree.txt", semantics);
  await page.getByRole("link", { name: "Lewati ke konten" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  expect(new URL(page.url()).hash).toBe("#main");
  await navigate(page, "Calendar");
  await page.getByRole("button", { name: "Bulan", exact: true }).click();
  await page.getByRole("button", { name: "20 November 2026", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hari yang lapang", exact: true })).toBeVisible();
});
