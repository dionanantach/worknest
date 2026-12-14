# ADR0002 — development control yang dipilih implementer

30 November2026. D14 memberi kewenangan pilihan teknis rutin dan layanan gratis. Dipilih control store development SQLite persisten pada host lokal, biaya layanan0, lokasi mesin pengguna; tidak menetapkan region cloud atau menaruh filesystem SQLite pada Vercel. DO SQLite tetap kandidat hosting kontrol nanti, bukan deployment yang telah diizinkan. Pilihan lokal ini tidak mengganti Sheets: hanya lane dan metadata operasi.

Implementasi actual `src/server/control/local-store.mjs` memakai transaksi BEGIN IMMEDIATE, unique keys, WAL/FULL synchronous. Tidak memakai process mutex/TTL sebagai bukti. Pending disimpan sebelum downstream action; restart tidak mengambil alih lane pending. Capability executor tidak dikirim ke browser/evidence. API finish hanya untuk hasil downstream yang diketahui terminal; implementasi executor pemanggil dan real Google proof masih wajib. Tidak ada endpoint yang menerima boolean proof dari client untuk membuka lane.

Actual `node --test spike/sqlite.test.mjs`:100races antara2proses independen pada file SQLite nyata; satu claim/satu frozen, SIGKILL kedua proses lalu reopen tetap frozen. Mismatch hash dan wrong capability ditolak. Evidence `../evidence/02-sqlite-provider.json`. Ini subset atomic control persistence, **bukan** bukti seluruh Google executor/vault/session/provider-host PASS.

Dokumentasi diperiksa: [SQLite transaction](https://www.sqlite.org/lang_transaction.html), [node:sqlite](https://nodejs.org/api/sqlite.html). Modul builtin pada Node24 terpasang masih experimental; pilihan ini development spike tanpa dependency baru. Stabilitas driver wajib ditinjau sebelum release. Tidak mengeklaim final provider production tersedia.

Google setup: Chrome berhasil dibuka melalui native CUA; browser access host tidak tersedia, native UI masih bisa dipakai. Chrome berhenti pada profile picker. User diminta memilih profil dev yang diizinkan dan membuka Google Cloud. Tidak memilih profil organisasi/data BPS secara spekulatif, tidak meminta password/client secret lewat chat. Konfigurasi API/OAuth akan dikerjakan agent setelah akses akun tersedia.
