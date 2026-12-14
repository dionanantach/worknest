# 03 — Core Workspace

Terapkan prompt00/AGENTS. Prasyarat **G02 PASS/GO** dengan spike-results nyata, bukan mock-only. Jika BLOCKED/FAIL, jangan melakukan live writes; kerjakan perbaikan spike yang relevan dan berhenti. Baca PRD, DATABASE_SCHEMA, ARCHITECTURE write protocol, SECURITY dan TEST_PLAN T18–T24.

## Tujuan

Hubungkan prototype ke Sheets melalui server repositories untuk Areas, Projects, Tasks/Subtasks, Settings dasar, Overview dan DailyFocus. Tidak Google API dari komponen/browser; spreadsheet ID diturunkan dari sesi server. Google Sheets tetap primary DB, tidak salinan domain di control store.

## Kerjakan

1. Implementasikan validator/parser/serializer header+UUID dan repository bounded/batch read. Jangan bergantung row number; read ulang mapping sebelum mutation di serial executor.
2. CRUD Areas/Projects/Tasks/Subtasks, filter/sort/search judul, optional classification, date/status/priority rules, archive/soft-delete/restore sesuai schema. Parent referential constraints ditegakkan server.
3. Semua writes memakai operation_id stabil, canonical hash dan expected_version melalui executor hasil spike. Batch domain + ActivityLogs marker. Conflict409 tampilkan latest/draft; unknown response pending/checking dan reconcile, bukan repeat append.
4. Overview memakai data nyata user aktif: tugas due/overdue, project progress derived, max tiga DailyFocus slots. Completion/reopen/rollback benar; subtask completion tidak otomatis parent done.
5. Daily Focus max tiga **slot termasuk done**, unique date/task/order. Empat concurrent adds hanya tiga sukses; reorder satu batch, keyboard accessible. Fokus tanggal sebelumnya tidak auto-carried.
6. Cache per akun/workspace/schema, clear saat switch/logout; private no-store server. Loading/empty/error/offline/pending states nyata, bukan mock toast sukses.
7. Recovery manual edit: pause/drain, revalidate schema/index, repair-needed read-only. Jangan clear sheet rusak.

## Gate G03

- Create/edit/complete/reopen/delete/restore task tersimpan setelah refresh dan perangkat kedua, termasuk tanpa area/project/deadline.
- Conflict dua proses satu version tidak lost update. Same intent retry satu effect. Unknown commit tidak ghost success atau duplicate.
- Tiga focus slots dan four-add race pass; project progress denominator0 benar; task deletion tidak menghapus Drive/Calendar.
- Dua akun tidak mengakses entity/operation/file pointer lain lewat body/query/path; caching tidak bocor.
- T18–T24 PASS, termasuk keyboard/mobile, meaningful integration+E2E; laporkan commands actual, bukan hanya compile.
- Steady-state request count dicatat dan tidak per-row; tidak broad scopes, token browser, team/Rust/later features.

Output source changes dan `docs/phase-reports/03.md` dengan data persistence/race evidence redacted, screenshot dan status G03. Jangan lanjut04 otomatis, jangan deploy/push. Calendar/Drive masih placeholder yang jelas sampai fase04.
