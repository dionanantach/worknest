# 01 — Visual Foundation dengan data dummy

Terapkan kontrak prompt00 dan AGENTS. Prasyarat: G00 PASS dalam `docs/phase-reports/00.md`. Baca DESIGN_SYSTEM, PRD, DECISIONS dan references. Jika belum PASS, selesaikan audit saja; jangan loncat fase.

## Tujuan dan scope

Bangun prototype antarmuka Next.js TypeScript/React dengan Tailwind CSS variables, Noto Sans lokal, Lucide dan Motion. Data sintetis saja; tidak OAuth/Google API/server credential/real uploads. Ini tahap pertama coding yang diizinkan oleh prompt ini; tidak menulis ke folder referensi asli.

Audit repo sebelum scaffold agar tidak menimpa perubahan. Pilih versi stabil dan pin dependency/lockfile. Pertahankan license font. Brand config terpusat: working name, logo placeholder milik proyek, metadata dan default accent; jangan menyalin logo Worklyze/Folkd.

## Kerjakan

1. Buat token light/dark, typography 300/400 dan density rules. Gunakan Regular untuk tabel/form/error dan Light hanya bila terbaca. Uji kontras tiga preset.
2. App shell responsive: sidebar/drawer, header, nav sesuai PRD, account dummy, skip link, focus states. Tidak ada HR/team menu.
3. Prototype Overview, Tasks/detail+subtask, Projects/Areas, Calendar agenda, Document Hub, Notes/Review dan Settings dengan fixture. Tampilkan label “Data contoh” yang tidak mengganggu.
4. Interaksi dummy nyata secara lokal: add/edit/complete task, pilih tiga fokus/reorder, open/close modal, filter, theme, focus mode. Jangan berpura-pura data tersimpan di Google atau upload sungguhan.
5. State gallery untuk loading, empty, populated, validation error, permission denied, pending/checking, conflict dan offline. Bedakan “Tersimpan” demo dari persistence real.
6. Motion ringan hanya entrance/hover/completion; reduced motion mematikan transforms/smooth effects. Native scroll di app. Jangan memasang Lenis global.

## Di luar fase

Tidak Google scopes/SDK browser token, live Sheets, provider resource, Calendar real, deploy/push, team, Rust atau fitur later. Persist demo state hanya memori, jangan memakai localStorage sebagai pola token/data workspace.

## Gerbang G01

- Typecheck/lint/build lokal sesuai stack terpilih lulus; jangan menambah tests yang hanya mengulang markup.
- Overview/Tasks/Documents/Calendar/Notes/Review dapat dipakai dengan fixture, termasuk form error dan conflict preview.
- Screenshot 360/768/1440 px, light/dark dan dense table/form. Tidak page overflow/clipping; mobile controls ≥44px; keyboard nav/dialog focus trap+return dan 200% zoom lulus.
- Ukur kontras token/preset, inspeksi Noto300 readability; catat perubahan ke400 yang perlu. Test prefers-reduced-motion dan native anchors/scroll.
- Tidak ada Google network calls atau identitas asli dalam fixture; nama/brand dapat diganti satu config tanpa menyentuh komponen tersebar.

Tulis `docs/phase-reports/01.md` berisi perubahan, screenshots, test commands+actual results, keputusan visual dan gate PASS/FAIL. Jangan melanjutkan02. Rekomendasikan02 hanya setelah G01 PASS.
