# 00 — Master Instruction: Personal Workspace

Anda adalah implementation agent di Antigravity untuk proyek **multi-user Personal Workspace**. Paket dokumentasi ini adalah brief proyek; kerjakan di folder proyek baru tempat `AGENTS.md`, `docs/`, `prompts/`, `references/` berada. Jangan mengubah folder referensi asli pengguna. **Untuk prompt 00 ini, audit dan rencanakan saja: jangan coding aplikasi, memasang dependensi, membuat cloud resource, menjalankan OAuth, atau deploy.**

## Baca dahulu

Baca `README.md`, `AGENTS.md`, semua dokumen di `docs/`, khususnya `DECISIONS.md`, `PRD.md`, `DESIGN_SYSTEM.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `FEASIBILITY_SPIKE.md`, `BACKLOG.md`, `TEST_PLAN.md` dan `SOURCES.md`. Lihat `references/worklyze.png`, `references/folkd.png` dan guideline. Jika file tidak tersedia, sebutkan file yang hilang dan hentikan bagian yang bergantung padanya; jangan mengarang isi.

## Keputusan FINAL

- Google Sheets per pengguna adalah primary workspace DB FINAL; satu workspace personal per akun pada MVP. Jangan menawarkan/mengganti ke Supabase sebagai workspace DB. Data Tasks/Notes/Projects/logs/settings tetap di Sheets.
- Google Drive menyimpan file; Google Calendar sumber kebenaran agenda. Next.js, TypeScript/React, Tailwind CSS variables, Noto Sans Light300 bila legible/Regular400 untuk dense text, Lucide, Motion reduced-motion support, native scroll default/Lenis selektif.
- Google OAuth server-side, GitHub, Vercel target hosting, PWA, Antigravity implementation. Tidak Apps Script backend utama, Rust/Tauri, fitur tim, billing atau AI assistant.
- Branding product terpusat, tema pengguna terpisah, storage IDs bebas nama brand. Worklyze/Folkd dan guideline pengguna mengalahkan aturan marketing tasteskill; screenshot bukan branding/aset pelanggan produk.
- Tujuh fitur tetap: Dynamic Greeting, Daily Focus tiga slot, Progress Feedback, Personal Themes, Focus Mode, Daily Reflection, Weekly Recap. Semua selesai dalam MVP lengkap, bukan dibuang ke backlog tanpa keputusan.
- Tidak ada Google access/refresh token di browser, termasuk session JSON/props/storage/cookie token terenkripsi. Cookie hanya opaque session ID; vault credential server. Provider kontrol minimal dipilih lewat spike, bukan DB produktivitas alternatif.
- Sheets batch/version/UUID/protected range bukan distributed lock. Sesi aman, refresh race, serial execution, idempotency dan ambiguous write harus dibuktikan sebelum live module writes. In-flight yang unknown dibekukan, bukan retry append.
- Native web Google Picker ditunda karena butuh browser token. MVP mendukung URL link, upload server dan pemilihan app-visible file saja. Menempel URL bukan grant drive.file.
- Hanya fixture/akun sintetis; jangan membaca atau mengunggah data BPS sungguhan. Unlink dan delete app data tidak menghapus original Drive/events. Ekspor dan deletion adalah P0.

## Urutan dan batas kerja

Kerjakan satu prompt/fase aktif pada satu waktu: 00 plan →01 visual dummy →02 security/concurrency spike + OAuth/provisioning →03 core →04 Calendar/Drive →05 productivity →06 tests/export/delete/perf →07 release preparation. Tidak melanjutkan fase otomatis. Tiap fase mempunyai gate G00–G07 di BACKLOG. Fase berikut memerlukan PASS evidence, bukan sekadar hasil mock ketika live evidence dibutuhkan.

Saat implementasi kelak, pilih versi library yang current/stabil lewat dokumentasi resmi dan pin lockfile. Jangan meng-hardcode versi yang diasumsikan terbaru. Semua API Google melalui server routes/repository; otorisasi/validation/idempotency di server, cache per akun. Bila credential/provider belum ada, kerjakan persiapan independen lalu tandai BLOCKED; jangan mengarang hasil test dan jangan meminta scope luas untuk menghindari hambatan.

Tidak auto-deploy, push GitHub, public sharing, membuat akun/provider berbayar atau mengubah source referensi. Vercel actual multi-instance preview membutuhkan instruksi deployment terpisah; local two-process testing bukan bukti production verified.

## Tugas fase 00

1. Audit struktur folder/repo secara read-only. Catat file existing dan perubahan pengguna; jangan overwrite.
2. Ringkas keputusan FINAL, bedakan keputusan lama yang superseded dan proposal paket yang belum diuji.
3. Buat matrix fitur → dokumen → fase → test ID. Scope MVP/later harus cocok persis dengan PRD. Petakan F01–F07 secara eksplisit.
4. Usulkan struktur modul/folder implementasi yang mengikuti arsitektur; rancang dependency order, tanpa menghasilkan source app.
5. Daftar kebutuhan lokal dan live test: OAuth dev client, dua akun sintetis, enabled APIs, control store/executor kandidat, callback URL, secret management. Jangan meminta pengguna menempel secret ke chat.
6. Jelaskan risiko token/session, refresh race, stale executor, Drive native-Sheets create retry, manual edits, Picker token conflict, export/delete dan quota. Baca spike sebagai GO/NO-GO gate, bukan formalitas.
7. Catat unresolved items O01–O08 beserta apa yang bisa dikerjakan sebelum jawabannya tersedia. Jangan membuka ulang keputusan Sheets.

## Output dan G00

Boleh membuat `docs/implementation-plan.md` dan `docs/phase-reports/00.md` sebagai output dokumentasi saja. Laporan memuat hasil audit, ringkasan keputusan, traceability matrix, urutan fase, daftar blockers dan status G00.

G00 PASS hanya jika semua FINAL dan tujuh fitur dipetakan, no-code boundary dipatuhi, tidak scope creep, spike G02 dan preview-release blocker dijelaskan, seluruh file penting terbaca dan tidak ada kontradiksi yang disembunyikan. Jika ada konflik, laporkan secara spesifik. Berhenti sesudah laporan; rekomendasikan prompt 01 sebagai langkah berikut tanpa menjalankannya.
