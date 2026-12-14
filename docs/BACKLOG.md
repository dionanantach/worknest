# Backlog, urutan dan gerbang

Semua pekerjaan berikut **belum diimplementasikan**. P0 berarti harus selesai untuk MVP lengkap; P1 adalah later setelah MVP, P2 ditunda tanpa komitmen. Gerbang memerlukan bukti, bukan checklist yang dicentang oleh agent tanpa menjalankan tes.

## Fase dan acceptance gates

| Fase/gate | Backlog P0 dan dependensi | Gate konkret | Bukti |
|---|---|---|---|
| 00 / G00 | B00 baca dokumen, audit repo/referensi, daftar risiko, rencana fase | Semua FINAL dirangkum benar; no-code plan memetakan tujuh fitur, scope, no-browser-token, G02 blocker dan open items | Plan + traceability matrix + daftar environment/credentials yang belum ada |
| 01 / G01 | B01 scaffold UI dummy sesudah G00; B02 tokens/brand/font; B03 shell/route/forms/state | Overview, Tasks, Documents, Calendar, Notes/Review mock berfungsi dengan fixture; 360/768/1440, keyboard, 200% zoom, reduced motion; tidak Google call | Screenshot light/dark, accessibility/contrast evidence, typecheck/build lokal |
| 02 / G02 | B04 S1 session vault; B05 S2 coordinator/idempotency; B06 S3 provisioning; B07 S4 measurement; sesudah G01 | S1–S3 PASS live minimal+fault tests, provider dipilih, dua proses berbagi kontrol, signup/retry/rename resume aman, Sheets tetap primary | spike-results, redacted traces, minimal Google tests, schema validator, env.example placeholders |
| 03 / G03 | B08 Areas/Projects/Tasks/Subtasks; B09 Overview + DailyFocus; B10 conflict/soft-delete/recovery; sesudah G02 GO | CRUD persisten dua perangkat, cross-account denied, task tanpa project, tiga fokus termasuk race empat add, rollback/unknown state benar | Integration/E2E, G03 report dan no-loss checks |
| 04 / G04 | B11 optional Calendar; B12 Drive upload/link/hub; B13 sagas, permission/errors; sesudah G03 | Create/edit/delete supported event terbukti di Google, external edit terlihat refresh, 412 aman; upload ke akun aktif; unlink mempertahankan original | Live Google sandbox evidence, permission denials, upload/link retry tests |
| 05 / G05 | B14 Notes/QuickLinks/DailyLogs; B15 Reflection/Recap; B16 Themes/Focus/Feedback; B17 Settings; sesudah G04 | F01–F07 seluruhnya berfungsi, timezone/week boundaries akurat, note/plain text safe, themes persist, no shaming | Feature matrix, unit+E2E, screenshots reduced motion/light/dark |
| 06 / G06 | B18 export/delete/disconnect; B19 security adversarial; B20 perf/quota/recovery; sesudah G05 | Seluruh P0 TEST_PLAN pass, export valid, deletion benar, no tokens/leaks, latensi/request budget terukur atau remediation selesai | Full results, perf data, export fixture validation, deletion after-state, risk log |
| 07 / G07 | B21 branding config; B22 PWA static-only; B23 release handoff; sesudah G06 | Brand rename tanpa ganti data ID; manifest/icons/offline safe; build/tests pass; local release pack lengkap; tidak deploy | Release checklist, smoke report, OAuth review checklist, remaining preview/production blockers eksplisit |

G02 local integration GO tidak menyatakan platform Vercel sudah diuji. Actual multi-instance preview wajib diuji setelah izin deploy terpisah; public launch tetap BLOCKED sampai bukti tersebut ada. Fase 07 selesai sebagai persiapan saja.

## Detail backlog inti

| ID | User story dan done condition |
|---|---|
| B04 | Saya dapat login dan logout semua perangkat; token tidak terlihat browser, revoke berlaku pada semua proses |
| B05 | Dua perangkat mengedit task sama; satu sukses, satu conflict tanpa kehilangan draft; unknown response tidak duplicate |
| B06 | Saya tidak membuat sheet manual; dua onboarding bersamaan hanya satu workspace siap, interrupted setup aman |
| B08 | Saya membuat task tanpa klasifikasi, menambah subtask, filter/sort, complete/reopen dan restore tanpa data lintas akun |
| B09 | Saya memilih/reorder tiga fokus tanggal lokal, termasuk saat perangkat kedua mengubah pilihan |
| B11 | Saya dapat menolak Calendar dan tetap bekerja; supported events read/write ke primary, unsupported ke Google UI |
| B12 | Saya upload contoh file atau simpan URL; open/unlink jelas, file asli tetap ada |
| B14 | Saya mencatat pekerjaan harian dan note tanpa format kompleks; XSS/formula payload tetap literal |
| B15 | Saya dapat refleksi satu kali per hari lalu edit; recap tidak double count task dan mengikuti week start |
| B16 | Saya memilih theme/focus mode dan mendapat completion feedback yang ramah/reduced-motion safe |
| B18 | Saya export dan keluar dari aplikasi; pilihan keep/trash DB jelas, original dan agenda tetap tersedia |
| B22 | Saya memasang app shell dan offline mendapat pesan aman tanpa melihat data user sebelumnya |

## Later yang dipertahankan sebagai opsi, bukan MVP tersembunyi

| Priority | Item | Prasyarat |
|---|---|---|
| P1 | Multi-calendar unified + calendar list selection | Scope ADR + access-role tests + UX |
| P1 | Native Picker/import arbitrary existing Drive file | Selesaikan konflik browser-token; selama aturan tetap tidak ada implementasi |
| P1 | Incremental Calendar sync/push notifications | Scope/lifecycle/channel renewal/410 tests |
| P1 | Recurring-series editing, attendees, Meet creation | Per-event ownership, invite consequences dan explicit confirmation |
| P1 | Large upload, secure preview, full-text indexing | Storage/security/quotas dan privacy ADR |
| P1 | Import/export round-trip UI, copy-based recovery | Schema migration/conflict/ownership safeguards |
| P2 | Rich editor, advanced dashboards, recurring tasks | Riset kebutuhan setelah beta |
| Excluded | Team, Rust/native desktop, AI assistant, billing | Butuh permintaan/scope baru; bukan extension otomatis |

## Definition of Done bersama

Validated requirements + implemented behavior + meaningful tests + accessible states + security checks + documented evidence. Tidak ada secrets/data BPS; no silent data loss; retry/reconnect realistis; originals aman; open issues tidak disembunyikan. Fase berikut tidak otomatis dijalankan dalam turn yang sama.

Tidak ada estimasi kalender pasti sebelum provider/OAuth/test accounts tersedia. Selesaikan blocker P0 sebelum polish later. Pemilik produk memutuskan nama/domain/biaya; implementer membuktikan keamanan/feasibility dan melaporkan gap.
