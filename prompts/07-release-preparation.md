# 07 — Branding, PWA & release handoff (tanpa deploy)

Terapkan prompt00/AGENTS. Prasyarat G06 PASS; jika security/data integrity gate belum lulus, kerjakan blocker terlebih dahulu. Baca DECISIONS unresolved, DESIGN_SYSTEM branding, SECURITY PWA/privacy/retention dan TEST_PLAN T41/T49–T53.

## Kerjakan

1. Audit brand config tunggal untuk name/shortName/tagline/description/logo/favicon/accent default/page metadata/PWA manifest/icons. Gunakan working title bila brand final belum dipilih; jangan invent trademark/domain atau menganggap OAuth brand sudah approved.
2. Jalankan brand rename test. UI/title/manifest berubah dari config, workspace UUID/Drive IDs/app discovery namespace tetap sama. Personal theme bukan product identity.
3. PWA MVP: manifest valid, icon purpose/sizes sesuai standar browser saat implementasi, install flow bila supported, responsive standalone, static shell offline message. Service worker tidak menyimpan auth/API/RSC/personalHTML/Drive media. Offline tidak membuka data pengguna terakhir atau mengantre mutation.
4. Siapkan `.env.example` placeholders dan setup/runbook lokal serta target Vercel: exact callback/domain/env separation, secret provisioning, vault/coordinator configuration, quota monitoring, reconnect, schema backup/migration/rollback, partial deletion dan incident response. Jangan menaruh secret/nilai akun asli di dokumentasi.
5. Siapkan release notes, privacy/data ownership copy, support/recovery guide dan checklist Google consent/verification. Jelaskan scope dan retention sebenarnya, original files/history limitations, Calendar optional, drive.file required untuk DB.
6. Jalankan final local typecheck/lint/build/tests, security/cache/PWA smoke dan screenshot final. Gunakan data sintetis saja; jangan upload screenshot referensi pihak ketiga sebagai aset produk publik.

## Gate G07

- T52/T53 dan cache/accessibility regression yang terdampak PASS; branding rename tidak memprovision ulang DB.
- PWA valid dan offline aman; tidak ada token/secret/private response di public bundle/cache.
- Semua prior phase report ada, Critical/High nol, test-results jelas actual vs blocked, open decisions punya owner dan dampak.
- Handoff mempunyai README setup, runbook, env placeholders, release notes, privacy copy, recovery/export/delete instructions, serta checklist controlled-preview dan production launch.
- Tidak ada deploy, push GitHub, domain registration, consent publication, public sharing atau cloud provisioning berbayar pada prompt ini.

## Status akhir yang jujur

G07 dapat berarti **“persiapan lokal selesai, siap controlled preview setelah izin terpisah”**. Public launch belum disetujui. Daftar release blocker minimum: brand/domain final, OAuth consent audience/verification, provider retention/cost approval, actual multi-instance Vercel tests, callback/cookie/security headers pada host preview, dan live end-to-end smoke setelah deployment yang diotorisasi.

Jangan menyatakan preview/production telah diuji jika belum ada host yang diotorisasi. Bila user kemudian meminta deploy, lakukan sebagai permintaan baru dengan checklist ini; tidak menjadi efek samping fase07.

Output `docs/RELEASE_CHECKLIST.md`, `docs/RUNBOOK.md`, `docs/RELEASE_NOTES.md`, `docs/phase-reports/07.md` dan ringkasan handoff. Laporkan apa yang selesai, tes actual, risiko/batas dan langkah berikut yang spesifik, lalu berhenti.
