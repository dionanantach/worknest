# 02 — Feasibility spike, Authentication & Setup

Terapkan prompt00/AGENTS. Prasyarat G01 PASS. Baca FEASIBILITY_SPIKE seluruhnya, ARCHITECTURE, SECURITY, DATABASE_SCHEMA, SOURCES, DECISIONS O01/O02 dan TEST_PLAN T01–T17. **Live core writes fase03 dilarang sebelum G02 GO.**

## Urutan wajib

1. Desain/evaluasi provider vault/session/control journal dan serial executor. Jangan memilih process-local mutex/Sheets lock/TTL lease saja. Catat primitive atomic, crash/stale caller guarantees, retention, biaya dan compatibility Vercel. Tidak membuat resource berbayar atau deploy.
2. Jalankan S1–S4 sesuai spike: mock fault simulator dahulu, lalu development Google test yang tersedia. Dua proses independen dengan kontrol bersama, tanpa shared memory. Bukti bahwa request menyentuh keduanya harus ada.
3. Jika safe session atau concurrency belum terbukti, pertahankan prototype read-only/dummy; tulis hasil BLOCKED/FAIL dan kebutuhan keputusan spesifik. Jangan memindahkan data ke Supabase/workspace DB lain.
4. Hanya setelah S1/S2 memenuhi kontrak, implementasikan Google Authorization Code server, opaque HttpOnly/Secure/SameSite session ID, encrypted token vault, refresh coordination, CSRF/origin/identity checks dan account status.
5. Implementasikan resumable provisioning state machine: stable key per subject, appProperties discovery dengan pagination, folder/files creation, spreadsheet+tabs+headers, pointer ID dan schema validation. drive.file saja untuk DB, no broad scopes.

## Kasus krusial

- Token Google tidak dikirim ke browser/session JSON/props/localStorage/cookie credential. Jangan memasang client Google token SDK sebagai shortcut.
- Subject bukan email sebagai binding; reconnect akun salah ditolak. Missing refresh_token response tidak menghapus yang lama; refresh-versus-revoke tidak resurrect grant.
- Dua login/setup bersamaan tidak membuat dua workspace. Rename/move tetap tersambung; 403/missing/trash/multiple candidates tidak auto-create baru.
- Drive generated ID tidak mendukung native Sheets create. Jika response create hilang, cari operation marker lalu reconcile/freeze; jangan blind retry create.
- Batch/version bukan CAS atau lock. Uji delayed apply, stale worker sesudah TTL, crash after Google commit/before journal commit, duplicate delivery dan control outage. Unknown outcome membekukan lane sampai aman, bukan unlock setelah timer.
- Hanya metadata teknis di control store; semua produktivitas di Sheets. Jangan menambah full payload queue persistence tanpa privacy ADR.

## Gate G02

S1–S3 PASS dengan provider adapter nyata yang dipilih dan live Google test minimum, seluruh T01–T17 relevant pass, 100 race iterations simulator, batas/latensi S4 terukur, no token exposure dan cross-account leak, setup resume aman. Google calls tidak boleh melampaui quota; jalankan live subset kecil dengan interval. Tidak mengklaim Vercel actual multi-instance telah diuji dari proses lokal.

Jika OAuth credentials/test account/provider belum tersedia, tetap kerjakan mock/harness/docs/env.example placeholder dan tandai live section BLOCKED. Jangan meminta secret dikirim dalam chat. G02 belum PASS sampai evidence wajib tersedia.

## Output

`docs/spike-results.md`, ADR provider/contract, schema/provisioning implementation minimal, `.env.example` placeholders, redacted traces/results dan `docs/phase-reports/02.md`. Laporan menyatakan GO/NO-GO fase03, residual risks dan blocker preview Vercel yang membutuhkan izin deploy terpisah. Jangan coding modul core, deploy, push, atau lanjut03 pada prompt ini.
