# ADR0003 — Neon Free control plane development

30 November2026. Dipilih implementer sesuai D14, **diimplementasikan dan diuji**. Sheets tetap database utama produktivitas; Neon hanya control metadata dan ciphertext credential. SQLite lokal hanya spike/backup terenkripsi; runtime tidak fallback ketika Neon gagal.

Project development baru `personal-workspace-control-dev`, AWS Singapore, Free plan terverifikasi console. Default branch bernama `production` adalah nama bawaan provider, bukan deployment aplikasi. Tidak billing/card/deploy/public sharing. Driver HTTP1.2.2 dipin. Primary read-write endpoint dibatasi adapter.

Primitive: transaksi PostgreSQL, unique primary keys, persistent lane row `FOR UPDATE`; SQL functions atomically claim/submit/finish. Capability random hanya executor, hash tersimpan. No lease TTL atau takeover. Sheets tidak memeriksa fencing token; karena itu pending/submitted tetap frozen ketika executor/request downstream belum known terminal. Duplicate intent membaca status; hash collision409. Unknown bukan saved. Control outage gagal tertutup. Payload command hanya memori, tidak durable queue Notes/Tasks.

Kompromi availability: crash/unknown yang belum memiliki terminal proof dapat membekukan workspace tanpa batas waktu. Tidak auto-retry create/refresh/write dan tidak menyimpulkan absence marker berarti no-commit. Fault harness supervisor dapat menyelesaikan kasus setelah **observed process exit + positive Google commit marker** dengan capability awal; ini test-only, bukan janji recovery otomatis di Vercel. Tidak ada endpoint yang menerima booleans sebagai terminal proof. Platform recovery dan forced termination harus diverifikasi pada preview yang diizinkan terpisah.

Evidence real:100races dua proses, SIGKILL/freeze, capability/hash/replay (`02-neon-control-live.json`); remote AES vault/CAS/sessions, approved encrypted migration,20actual Google refresh requests melalui dua proses per akun; actual Google two-process stale edit+duplicate replay dan delayed/lost-response faults. Dua proses Next production lokal berbagi sesi remote dan survive SIGKILL salah satu proses (`02-two-next-servers.json`). Google-fault provisioning cases memakai real control+engine dengan synthetic upstream; actual normal Google setup dua akun dan ready-parallel validation terpisah. Jangan menyebut simulator sebagai live Google.

Perbandingan: Upstash ditolak karena [consistency](https://upstash.com/docs/redis/features/consistency) eventual/LWW bukan kontrak atomic journal. Durable Objects sebelumnya kandidat, membutuhkan worker deployment terpisah. Postgres dipilih karena serialisasi metadata bisa diuji tanpa deploy aplikasi/worker dan free development tersedia. Tidak mengubah FINAL Sheets.

## Retention dan biaya yang diverifikasi

[History window](https://neon.com/docs/postgres/backup-restore/history-window), dibaca30November2026: Free menyimpan change history6jam, di luar window WAL dihapus otomatis. Console project juga menampilkan6hours. [Project recovery](https://neon.com/docs/manage/projects): deleted project bisa dipulihkan7hari; berbeda dari row/PITR retention. Keduanya di bawah target teknis≤30hari; bukan klaim forensik immediate erasure. Tidak membuat snapshot/branch backup tambahan; jika nanti dibuat, retention/deletion harus direview lagi. Restore control tidak boleh melayani request sebelum reapply deletion/revocation dan keyring yang benar.

[Neon Free limits](https://neon.com/faqs/free-plan-limits-and-quotas):$0,1GB/project,100CU-hours/month/project,5GB transfer/month/project saat review. Tidak memberi izin upgrade otomatis. Provider dapat mengubah limit; cek lagi sebelum preview. No paid scheduled backups. Kunci AES/HMAC hanya `.env.local` server0600; console connection snippet tersimpan sementara di ignored private folder0600. Bukan browser application credential.

G02 belum otomatis GO karena ADR ini; lihat phase report untuk mandatory evidence matrix dan remaining work. Actual Vercel multi-instance, HTTPS/cookies, preview isolation dan timeouts tetap release blockers; tidak deploy untuk menutupnya tanpa instruksi terpisah.
