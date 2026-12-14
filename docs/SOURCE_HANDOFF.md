# Source handoff untuk pembimbing

14 Desember 2026, Asia/Makassar. Scope: snapshot source Next.js untuk GitHub privat `dionanantach/worknest`, branch `dev`. Repo Apps Script `personal-workspace-pwa` tetap utuh. Tidak ada deployment atau penambahan collaborator.

## Kelengkapan dan perubahan

Seluruh file aplikasi pada src/public/scripts/spike/tests/prompts dibandingkan byte-per-byte terhadap folder asal sebelum commit. Kredensial, sesi, data runtime, backup, evidence/screenshot dan referensi desain pihak ketiga tidak disertakan. Folder asli tidak diubah oleh persiapan handoff; build/install dilakukan pada salinan terisolasi tanpa .env.local.

README baru menjelaskan demo, setup dan batas integrasi; README lama diarsipkan di README-original.md. D86 mencatat izin GitHub. .gitignore diperketat untuk artefak lokal/rahasia. next-env.d.ts digenerasikan ulang oleh build Next ke .next/types. Satu perubahan lockfile: minimatch transitif ESLint 11.0.9 ke 11.0.13; seluruh dependensi langsung tetap. Patch diverifikasi terhadap https://github.com/advisories/GHSA-3924-r96c-gp9w (versi perbaikan minimal 11.0.10). Tidak mengganti kode aplikasi atau schema.

## Pemeriksaan aktual

| Pemeriksaan | Hasil |
|---|---|
| npm ci --ignore-scripts --no-audit --no-fund | PASS pada salinan bersih, 517 packages |
| npm run typecheck | PASS |
| npm run lint | PASS |
| npm run test:spike | PASS 142/142, fixture sintetis saja |
| npm run build | PASS tanpa kredensial lokal |
| npm audit --json | PASS 0 vulnerabilities termasuk development |
| Browser demo, suite prototype | PASS 6/6 pada build produksi terisolasi |
| Pemeriksaan AppSec source dan pola rahasia pada kandidat Git | Tidak ditemukan rahasia atau unsafe HTML/eval/private debug logging pada source runtime; autentikasi/CSRF/account guard ditinjau dengan unit/fault regression |

Run spike awal di sandbox:141/142 karena listen EPERM pada127.0.0.1. Rerun berizin loopback:142/142. Tidak ada live Google/Neon test yang dijalankan.

Browser memakai konfigurasi sementara port3107 agar tidak mengganggu server pengguna. Run awal5/6: assertion external request hardcoded port3000 menganggap aset lokal3107 sebagai external. Salinan harness sementara hanya mengganti origin3000→3107; semua assertion dipertahankan, rerun6/6PASS15,4s. File tes yang dikomit tetap asli dengan default3000. Artefak sementara tidak diunggah.

Pemeriksaan kelengkapan menemukan account/preview sempat dikecualikan oleh filter preview aset yang terlalu luas. Route dikembalikan persis dari source asli sebelum commit, lalu build final diulang. Seluruh source dibandingkan ulang; tidak ada route hilang dalam handoff final.

## Batas dan gate

Gate handoff source lokal PASS setelah audit dan pemeriksaan di atas. Ini tidak menutup G07/production security secara keseluruhan. Setup Google/Neon baru dari nol, live OAuth end-to-end, host HTTPS/multi-instance, push provider→banner perangkat, dan hosted scheduler tidak diuji pada handoff. Data Google, sesi dan kredensial pengembang tidak ikut.

verify:originals membutuhkan baseline/evidence dan references internal yang sengaja tidak didistribusikan; tidak diklaim PASS di paket ini. Dokumen fase menyimpan histori hasil terdahulu, bukan hasil pengujian ulang pada handoff. Audit otomatis/source review terbatas tidak menjamin seluruh kemungkinan celah telah hilang.

Pembimbing dapat membaca source atau download ZIP setelah menerima undangan repo privat. Untuk demo gunakan README. Tidak menambahkan lisensi open-source atau memberi hak redistribusi screenshot pihak ketiga.
