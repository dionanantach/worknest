# Worknest

Worknest adalah aplikasi workspace pribadi untuk mengelola tugas, proyek, catatan, dokumen, dan agenda dalam satu tempat. Data produktivitas disimpan di Google Sheets milik masing-masing pengguna. File disimpan di Google Drive, sedangkan agenda terhubung ke Google Calendar.

## Fitur

- Tugas dan proyek, tampilan papan atau daftar, tenggat, dan tugas berulang.
- Fokus harian, log pekerjaan, refleksi, dan ringkasan mingguan.
- Catatan dengan editor teks serta tautan ke proyek dan dokumen.
- Penjelajah Drive, unggah file, dan akses cepat ke file atau folder.
- Integrasi opsional Google Calendar dan Google Tasks.
- Tema terang/gelap, tampilan mobile, dan notifikasi tenggat.

## Teknologi

Next.js, React, TypeScript, Tailwind CSS, Lucide, dan Motion. Autentikasi menggunakan Google OAuth. Neon menyimpan sesi, kredensial terenkripsi, dan koordinasi operasi server; data tugas dan catatan tetap di Google Sheets.

## Menjalankan lokal

Gunakan Node.js 24 LTS dan npm.

```bash
git clone https://github.com/dionanantach/worknest.git
cd worknest
npm ci
npm run dev
```

Buka **http://127.0.0.1:3000/demo** untuk mencoba aplikasi dengan data contoh. Demo tidak memerlukan kredensial. Perubahannya hilang saat halaman dimuat ulang.

Halaman utama di **http://127.0.0.1:3000** menggunakan login Google dan membutuhkan konfigurasi integrasi.

## Konfigurasi Google

Salin `.env.example` menjadi `.env.local`, lalu isi konfigurasi server untuk Google OAuth, Neon, dan kunci enkripsi. Kredensial tidak disertakan dalam repo.

Callback OAuth lokal: `http://127.0.0.1:3000/api/auth/callback`. Akun penguji dan Google APIs perlu dikonfigurasi di project Google Cloud yang digunakan. SQL untuk penyimpanan kontrol tersedia di `src/server/control/`.

Setup integrasi masih dilakukan manual. Beberapa script di `scripts/` ditujukan untuk migrasi dan pengujian akun development; periksa isinya sebelum menjalankannya.

## Pengujian

```bash
npm run typecheck
npm run lint
npm run test:spike
npm run build
```

Untuk pengujian browser, pasang Google Chrome lalu jalankan `npm run test:e2e` setelah build. Tes memakai data contoh. Hasil pemeriksaan terakhir tersedia di [catatan pengujian source](docs/SOURCE_HANDOFF.md).

## Status

Aplikasi masih dalam pengembangan dan belum di-deploy. Target hosting berikutnya adalah Cloudflare. Konfigurasi production dan pengujian pada hosting belum selesai. Pengingat latar belakang saat ini membutuhkan proses lokal yang tetap berjalan.

## Dokumentasi

- [Arsitektur](docs/ARCHITECTURE.md)
- [Struktur data](docs/DATABASE_SCHEMA.md)
- [Keamanan dan pengelolaan data](docs/SECURITY.md)
- [Keputusan proyek](docs/DECISIONS.md)
- [Laporan fase](docs/phase-reports/)

Kredensial, data akun, backup lokal, dan referensi desain pihak ketiga tidak disertakan. Beberapa tautan evidence pada dokumen lama merujuk ke berkas pengujian internal yang tidak dipublikasikan.
