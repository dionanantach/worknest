# Worknest — Personal Workspace

Source code aplikasi workspace personal untuk review pembimbing. Snapshot handoff: 14 Desember 2026 (Asia/Makassar). Ini versi Next.js, berbeda dari repo lama `personal-workspace-pwa` berbasis Google Apps Script.

## Menjalankan demo tanpa kredensial

Prasyarat: Node.js 24 LTS dan npm.

```bash
npm ci
npm run dev
```

Buka **http://127.0.0.1:3000/demo**. Demo memakai data contoh di memori tab; perubahan bukan data Google yang persisten. Tidak perlu membuat `.env.local` untuk demo. Halaman `/` adalah login integrasi development dan memerlukan konfigurasi terpisah.

## Isi source

- `src/app`: halaman, route API, stylesheet, manifest.
- `src/components`, `src/lib`, `src/config`: antarmuka, helper, konfigurasi produk.
- `src/server`: autentikasi server, validator, repository Google, koordinasi write, ekspor/lifecycle dan SQL kontrol.
- `public`, `src/assets`, `worknest-brand-kit`: aset aplikasi dan lisensi font; preview desain internal dikecualikan.
- `spike`, `tests`, `scripts`: unit/fault tests, Playwright dan alat development/integrasi.
- `docs`, `prompts`: spesifikasi, keputusan, laporan fase dan konteks implementasi.

## Pemeriksaan lokal

```bash
npm run typecheck
npm run lint
npm run test:spike
npm run build
npm run start
```

`test:spike` menggunakan fixture sintetis; satu harness membutuhkan izin listen di loopback. Untuk browser regression: pasang Google Chrome, jalankan build, lalu `npm run test:e2e`. Hasil uji yang benar-benar dijalankan untuk handoff dicatat di [laporan handoff](docs/SOURCE_HANDOFF.md).

## Integrasi Google

Demo di atas adalah jalur tercepat untuk review. Fitur asli memerlukan Google OAuth client development, akun penguji berizin, Google APIs, Neon untuk kontrol minimal, serta kunci enkripsi/sesi server milik lingkungan penguji. Nama variabel tersedia di `.env.example`; isi privat disimpan hanya di `.env.local` yang diabaikan Git. Jangan memakai atau meminta token/sesi akun pengembang.

Runtime autentikasi saat ini dibatasi development lokal (`APP_ENV=local`, host `127.0.0.1`/`localhost`, `CONTROL_PROVIDER=neon-development`). Callback lokal: `http://127.0.0.1:3000/api/auth/callback`. Source SQL kontrol ada di `src/server/control/`. Setup integrasi baru belum diuji dari nol sebagai one-command installer; jangan menjalankan seluruh script secara massal. Sejumlah script melakukan migrasi, provisioning, reset, atau pengujian lifecycle pada akun sintetis yang dikonfigurasi.

Google Sheets tetap DB utama produktivitas per akun; Drive menyimpan file; Calendar sumber agenda; Google Tasks opsional. Neon menyimpan sesi, kredensial terenkripsi, pointer dan koordinasi, bukan salinan Notes/Tasks. Google token hanya di server.

## Batas distribusi dan status

Kredensial, sesi lokal, backup, hasil build, data akun dan screenshot evidence tidak disertakan. Referensi visual pihak ketiga di `references/` juga tidak didistribusikan; tautan sumber tetap ada di dokumentasi. Karena berkas audit referensi internal tidak ikut, `npm run verify:originals` bukan pemeriksaan yang dapat direproduksi dari paket ini. Script-nya dipertahankan sebagai source historis.

Ini handoff source untuk review, bukan deployment atau klaim production-ready. Hosting HTTPS, konfigurasi production, uji multi-instance host dan notifikasi perangkat nyata masih memiliki batas yang tercatat di laporan fase. Banyak dokumen memuat status historis; baca [DECISIONS](docs/DECISIONS.md), laporan fase terbaru, dan [SOURCE_HANDOFF](docs/SOURCE_HANDOFF.md). [README asli](docs/README-original.md) disimpan untuk konteks historis; tautan relatifnya mengikuti lokasi asal.

Repo privat: akses pembimbing perlu undangan akun GitHub dari pemilik. Tidak ada collaborator yang ditambahkan otomatis. Tidak ada lisensi redistribusi umum atau hak atas referensi pihak ketiga yang diberikan oleh handoff ini.
