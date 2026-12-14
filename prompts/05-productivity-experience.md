# 05 — Notes, logs dan tujuh fitur produktivitas

Terapkan prompt00/AGENTS. Prasyarat G04 PASS. Baca PRD F01–F07, schema, DESIGN_SYSTEM dan TEST_PLAN T35–T38/T49–T50. Fase ini menuntaskan pengalaman MVP; jangan membuang salah satu tujuh fitur ke later.

## Kerjakan

1. Notes plain text/title/pin, QuickLinks HTTPS + icon/order, DailyLogs activity/result/obstacles/learning dan Relations attachment/reference yang allowlisted. Bukan block editor; tidak raw HTML/URL fetching.
2. F01 Dynamic Greeting: timezone workspace, interval05/11/15/18 sesuai PRD, fallback nama aman, update pada pergantian waktu/tanggal.
3. F02 Daily Focus: finalisasi tiga slot termasuk done dari core, order keyboard, empty/previous-day states, no auto-replacement. Validation tetap server/serial.
4. F03 Progress Feedback: completion singkat dan accessible live announcement; reduced-motion statis; gagal mutation rollback visual+angka, unknown tidak ditandai confirmed.
5. F04 Personal Themes: light/dark/system dan terracotta/forest/blue di Settings, konsisten lintas perangkat, semua preset kontras AA; bedakan dari product branding.
6. F05 Focus Mode: hilangkan panel tambahan tanpa menghilangkan fungsi keluar, keyboard/Escape sesuai dialog rules, tidak hapus/memindah data. State per-tab, bukan fullscreen paksa.
7. F06 Daily Reflection: satu nondeleted per tanggal lokal, tiga field pencapaian/kendala/next action minimal satu isi, edit/version conflict-safe.
8. F07 Weekly Recap deterministik: week_start dan timezone, [start,next), task done saat ini+completed_at dalam rentang, logs/reflections/focus, no double count. Reopened task tidak dihitung done, label tanggal+last update; kosong tanpa menyalahkan pengguna.

## Gate G05

- F01–F07 masing-masing punya demo/data persistence+test yang bermakna; tujuh baris feature matrix PASS, tidak hanya screenshot placeholder.
- Notes/logs/links/reflections di Sheets akun benar dan survive refresh/perangkat kedua; optional classifications dan Relations tervalidasi.
- Greeting boundary, local midnight, Monday/Sunday week start, DST/year boundary dan reopened task recap benar.
- Theme persistence, preset contrast, 360/768/1440, keyboard, font300 legible/400 dense dan reduced motion lolos; tidak Lenis global.
- T35–T38/T49–T50 PASS. Plain text escaping/URL/formula validation mengikuti SECURITY; test injeksi lengkap dilanjut06.

Output `docs/phase-reports/05.md` dengan feature matrix, actual tests, screenshots dan remaining risks. Jangan AI summary, streak punishment, gamification kompleks, rich blocks atau team features. Tidak deploy/push/lanjut06 otomatis.
