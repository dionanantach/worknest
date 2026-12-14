# Personal Workspace — paket dokumentasi & prompt

> **Status implementasi lokal (30 November 2026):** fase 00/01 dan spike fase 02 dicatat di `docs/phase-reports/`. Instruksi pengguna terbaru mengizinkan kelanjutan otomatis hanya setelah gate PASS (D13). Bagian paket baseline di bawah tetap sebagai konteks historis. Lihat `docs/CHECKPOINT.md` untuk status terakhir; demo bukan workspace Google yang persisten.

## Menjalankan prototype lokal

Node 24 LTS/npm. Dari root proyek: `npm ci`, lalu `npm run dev` dan buka http://127.0.0.1:3000. Root kini memakai login server dan workspace Sheets untuk akun development yang telah dikonfigurasi privat; tanpa konfigurasi login tidak dapat dijalankan. Prototype referensi tetap tersedia di `/demo` tanpa credential, hanya memori tab. G02–G05 lokal PASS: modul inti, Document Hub, Calendar opsional, Notes/log/refleksi/recap tersedia. Fase06 export/lifecycle/security/performa sedang dikerjakan; lihat checkpoint dan laporan gate untuk bukti serta batasnya.

Pemeriksaan: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e` (Chrome terpasang, context terisolasi), `npm run test:spike`, `npm run verify:originals`. Bukti actual di `docs/evidence/` dan phase reports. Lockfile dipin; sumber/font/license referensi dipertahankan.

Versi 1.0 • 30 November 2026 • Bahasa kerja: Indonesia.

Paket ini siap dipakai sebagai brief implementasi Antigravity. **Tidak ada aplikasi yang dibuat, integrasi yang dijalankan, atau deployment dalam penyusunan paket ini.** Semua hasil uji aplikasi masih belum dijalankan; kriteria di bawah adalah kewajiban implementasi mendatang.

## Mulai di Antigravity

1. Ekstrak paket ke folder proyek baru yang dapat dibaca Antigravity. Jadikan isi folder ini akar proyek: `AGENTS.md`, `docs/`, `prompts/`, dan `references/` sejajar. Jangan memakai folder referensi asli sebagai akar proyek.
2. Buka [prompts/00-master-instruction.md](prompts/00-master-instruction.md). Tempel seluruh isinya sebagai prompt pertama. Prompt tersebut hanya meminta audit, rencana, dan kesiapan fase, belum coding.
3. Lanjutkan satu per satu 01–07. Jangan menempel delapan prompt sekaligus. Fase berikutnya hanya dimulai setelah bukti gerbang sebelumnya lengkap dan dinyatakan PASS.
4. Fase 02 memuat spike keamanan dan koordinasi penulisan. Jika gagal, blokir integrasi tulis dan fase 03; pertahankan prototype dummy. Jangan mengganti Sheets diam-diam.
5. Fase 07 menghasilkan kesiapan rilis, **tanpa deploy, push, publikasi, atau tindakan berbayar otomatis**.

## Indeks

| Berkas | Fungsi |
|---|---|
| [AGENTS.md](AGENTS.md) | Kontrak kerja agent implementasi |
| [PRD](docs/PRD.md) | Pengguna, scope MVP/later, alur dan acceptance produk |
| [Design System](docs/DESIGN_SYSTEM.md) | Referensi, token, komponen, aksesibilitas dan motion |
| [Architecture](docs/ARCHITECTURE.md) | Batas data, integrasi, provisioning dan kontrak API |
| [Database Schema](docs/DATABASE_SCHEMA.md) | Tab, kolom, validasi, relasi dan migrasi Sheets |
| [Security](docs/SECURITY.md) | OAuth, sesi, isolasi, ekspor dan penghapusan |
| [Backlog](docs/BACKLOG.md) | Urutan kerja, dependensi dan gerbang G00–G07 |
| [Test Plan](docs/TEST_PLAN.md) | Skenario, fault injection dan bukti penerimaan |
| [Feasibility Spike](docs/FEASIBILITY_SPIKE.md) | Pembuktian server token/session dan multi-instance writes |
| [Decisions & Open Items](docs/DECISIONS.md) | Keputusan FINAL, rancangan baru dan hal belum terbukti |
| [Sources](docs/SOURCES.md) | Dokumentasi resmi Google yang diperiksa |
| [Traceability](docs/TRACEABILITY.md) | Peta requirement, fitur, fase dan test |
| [References](references/README.md) | Salinan referensi dan aturan penggunaan |

| Prompt | Hasil |
|---|---|
| [00 Master](prompts/00-master-instruction.md) | Audit dan rencana tanpa kode |
| [01 Visual Foundation](prompts/01-visual-foundation.md) | Prototype dummy dan fondasi UI |
| [02 Auth & Setup](prompts/02-auth-and-setup.md) | Spike, OAuth server, provisioning aman |
| [03 Core Workspace](prompts/03-core-workspace.md) | CRUD inti dan Daily Focus |
| [04 Google Integration](prompts/04-google-integration.md) | Calendar dan Document Hub |
| [05 Productivity](prompts/05-productivity-experience.md) | Notes, log, refleksi, tema, recap |
| [06 Testing](prompts/06-testing-and-optimization.md) | Keamanan, fault handling dan performa |
| [07 Release Preparation](prompts/07-release-preparation.md) | PWA, branding dan paket handoff |

## Keputusan kunci

Google Sheets **per pengguna adalah FINAL primary workspace DB**. Google Drive menyimpan file, Google Calendar menjadi sumber kebenaran agenda. Next.js + TypeScript/React, Tailwind CSS variables, Noto Sans 300/400, Lucide, Motion dengan reduced motion, native scroll dengan Lenis selektif, Google OAuth, GitHub, Vercel, PWA, Antigravity. Tidak ada Supabase sebagai DB workspace, Rust, atau fitur tim.

Multi-user berarti banyak akun yang terisolasi, satu workspace personal per akun dalam MVP. Penyimpanan server minimal untuk kredensial, sesi, pointer workspace, dan koordinasi belum dipilih; ini tidak boleh menjadi salinan database produktivitas.

MVP lengkap berakhir pada G07, mencakup tujuh fitur produktivitas. Branding final dan provider kontrol server masih terbuka. Lihat keputusan dan batas scope sebelum implementasi.

## Kualitas paket

Referensi asli hanya dibaca. Salinan Worklyze/Folkd, guideline dan font disertakan agar paket dapat dipindahkan. Hash sumber dicatat dalam `references/original-sha256.json`. [PACKAGE_VERIFICATION.md](PACKAGE_VERIFICATION.md) mencatat pemeriksaan paket; bukan bukti bahwa aplikasi sudah lolos tes.


### D34 — independent Drive sources (local)

Login workspace and additional Drive authorization are separate. Documents → Tambah akun Drive asks Google for metadata-only access and preserves the active workspace login; select the account under Sumber akun Drive. Upload remains the workspace account. Apply the additive control-only extension on an existing configured Neon environment with `node --env-file=.env.local scripts/apply-drive-connections-schema.mjs` before using this feature (applied in the current local environment). No Google Sheets schema migration. See DECISIONS D34 and projects-drive/drive-connections-live evidence for tests and pending real-user consent.

### D82/D83 — Local Web Push & mobile Documents

Mobile grid sekarang2kolom dengan thumbnail privat bila Google memberikan akses; file lain memakai ikon. Web Push: buka lonceng→Aktifkan notifikasi→izinkan perangkat→Kirim notifikasi uji. Reminder saat deadline Task (all-day09.00 workspace zone), payload generic. Tidak otomatis sinkron background Google Tasks.

Setup lokal existing Neon: npm run push:setup (tabel teknis dan ignored key0600), lalu npm run push:watch di terminal terpisah. Worker hanya berjalan selama proses/laptop aktif; tidak ada hosted scheduler/deploy otomatis. Logout/session expiry menghentikan push. iPhone/iPad perlu Home Screen PWA dan dukungan Web Push; hosting HTTPS/OS banners masih memerlukan verifikasi perangkat nyata. Lihat phase07D82 untuk evidence dan batas gate; public VAPID identity boleh dikirim, private key/Google token tetap server.
