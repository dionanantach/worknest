# Test Plan

Status: **rencana, belum ada hasil uji aplikasi**. Paket dokumentasi diperiksa terpisah dalam PACKAGE_VERIFICATION. P0 wajib sebelum MVP siap untuk controlled preview; platform test tetap menunggu izin deploy terpisah.

## Lingkungan, fixture dan evidence

Unit/domain memakai clock deterministik, mock Google dengan delayed apply/response, dan fake control adapter yang mendukung fault injection. Integration memakai dua proses independen dengan kontrol store sama. E2E memakai browser contexts A/B yang terisolasi, akun uji Google sintetis, keyboard dan mobile viewport. Tidak memakai data/file/akun kerja BPS.

Fixture standar: Areas Belajar/Pribadi; 100 project, 1.000 task dengan todo/in_progress/done/cancelled/due/no-date, 200 notes/docs; sebagian tanpa project; data kosong; batas teks; ID invalid/duplicate; deleted/archive; tanggal di month/year/DST boundary. Perf kecil dan besar dipisahkan. Real Google tests dibatasi quota, dicatat efek final, tidak mem-burst semua mock scenarios.

Evidence per test: ID requirement/test, tanggal, environment/versions, sanitized input, langkah/repro command, expected/actual, PASS/FAIL/BLOCKED, output/screenshot/trace yang relevan, severity dan follow-up. Jangan screenshot token/credentials/akun personal atau menyatakan live pass dari mock.

## Matriks P0

| ID / gate | Kasus | Langkah pokok | Hasil wajib |
|---|---|---|---|
| T01 / G02 | Login valid | OAuth code server → session → fetch profile | Subject binding benar, opaque cookie, session di dua proses |
| T02 / G02 | OAuth attacks | Bad state/nonce, replay code, wrong issuer/aud/expiry, malicious returnTo | Ditolak tanpa sesi atau redirect eksternal |
| T03 / G02 | Token exposure | Inspect browser storage/cookie body/network/HTML/RSC/bundle/logs | Tidak token Google/encryption key; callback query tidak dilog |
| T04 / G02 | Token refresh race | 20 requests lewat dua proses dengan token expired | Coordinated refresh, version monoton, refresh_token lama dipertahankan bila absent |
| T05 / G02 | Revoke/logout race | Tunda refresh, logout-all/disconnect, resume late refresh | Tidak resurrect credential/session; kedua proses menolak replay |
| T06 / G02 | Session lifecycle | Idle24h/absolute7d, session rotation/fixation, logout/all | Expiry/revocation berlaku, old ID ditolak |
| T07 / G02 | Vault/key/outage | Ciphertext tamper, rotate key, store unavailable | Fail closed, tidak fallback ke browser/Sheets |
| T08 / G02 | Least privilege | Grant drive.file saja, buat/read/write DB, inspect scopes | Tidak spreadsheets/full-drive scope; Calendar belum diminta |
| T09 / G02 | Provision parallel | Dua first-login/setups, sama akun | Satu READY spreadsheet/folder set; journal/pointer konsisten |
| T10 / G02 | Provision interrupted | Crash tiap state, hilangkan create response, delay search visibility | Resume atau ambiguous safe freeze; tidak create kedua secara blind |
| T11 / G02 | File discovery | Rename/move, pagination, >1 candidate, trashed, permission removed | ID tetap; ambiguous/missing/inaccessible berbeda; tidak auto-reset |
| T12 / G02 | Schema damage | Missing/duplicate header, reorder column, duplicate UUID, version future | Correct mapping atau read-only repair; tidak clear data |
| T13 / G02 | Stale writes | Dua proses edit expected_version sama; run 100 simulator races | Satu commit + satu conflict; no lost updates |
| T14 / G02 | Idempotency | Same key/hash 20×; key sama/hash beda | Satu effect; hasil sama atau mismatch409 |
| T15 / G02 | Unknown commit | Delayed apply, lost response, crash after apply | Pending/checking, marker reconciliation; no blind reissue |
| T16 / G02 | Stale executor | Pause A lewat lease expiry; jalankan B; resume A | Tidak stale call; bila tidak terbukti, G02 FAIL |
| T17 / G02 | Coordinator outage | CAS/queue unavailable, duplicate delivery | Tidak bypass ke Google; aman blocked |
| T18 / G03 | Core CRUD | Create/edit/archive/delete/restore area/project/task/subtask | Persist refresh/perangkat kedua; FK/versions benar |
| T19 / G03 | Optional classification | Task tanpa area/project/deadline, project area mismatch | Tanpa klasifikasi sah, mismatch ditolak jelas |
| T20 / G03 | Completion/progress | Complete/reopen/cancel, subtask all done, project zero tasks | completed_at benar; parent tidak auto-done; 0 denominator jelas |
| T21 / G03 | Focus constraints | Add empat concurrent, duplicate task, reorder/delete/complete | Tiga slot max termasuk done, unik/order konsisten, keyboard reorder |
| T22 / G03 | Parent deletion | Delete task dengan subtasks/focus/docs/event; restore | Internal batch benar; original/event utuh; fokus tidak auto-overbook |
| T23 / G03 | Optimistic error | Simulasi rejected write/429/timeout | Rollback definite failure; unknown checking, tidak saved palsu |
| T24 / G03+06 | IDOR | Swap workspace/entity/file/calendar/op/export/delete ID antar A/B | 403/404 generik, tidak data/metadata user lain |
| T25 / G04 | Calendar opt-out | Deny Calendar, revoke Calendar lalu pakai Tasks | Core bekerja, status reconnect tepat; drive DB tetap diperlukan |
| T26 / G04 | Calendar supported CRUD | Buat/edit/delete ordinary primary event; refresh Google UI dan app | Efek nyata di Calendar, app display sesuai sumber |
| T27 / G04 | Calendar source/version | Ubah event di Google, app refresh; stale ETag update/delete | External change terlihat, 412 conflict bukan overwrite |
| T28 / G04 | Calendar pagination/time | >1 page, all-day end exclusive, DST, timezone, 42-day cap | Tidak event hilang/double; all-day tidak bergeser |
| T29 / G04 | Unsupported events | Recurring instance/master, attendees, read-only/special event | Read sah, write disabled; open Google Calendar |
| T30 / G04 | Event retry saga | Lost insert response/link save failed | Stable ID+reconcile; tidak duplicate create; link dapat retry sendiri |
| T31 / G04 | Upload validation | Valid small file, >3MiB, false MIME, SVG/HTML/executable | Allowed file di Drive user aktif, invalid ditolak sebelum proses berlebihan |
| T32 / G04 | Upload/link retry | Drive succeeds, Sheets link fails, retry; denied folder | Reuse file operation marker, tidak duplicate upload, error aman |
| T33 / G04 | Original preservation | Unlink hub entry, soft-delete log/project, delete app data | Source Drive tetap ada; Calendar tetap ada; tidak public permissions |
| T34 / G04 | Existing Drive URL | Paste arbitrary inaccessible Drive URL | Link-only tersimpan, tidak klaim API grant atau metadata palsu |
| T35 / G05 | Greeting dates | 04:59/05:00/10:59/11:00/14:59/15:00/17:59/18:00 + timezone change | Sapaan interval tepat, fallback nama aman |
| T36 / G05 | Notes/log/reflection | Max/empty fields, one reflection/day, second-device edit | Plain text persistent, uniqueness, conflict-safe |
| T37 / G05 | Weekly Recap | Monday/Sunday start, local midnight/year boundary, reopened task, no tasks | Range [start,next), no double count, humane empty state |
| T38 / G05 | Themes/focus/feedback | Preset light/dark/system, completion fail, Escape focus | Persist, no layout/data loss, status accessible/reduced motion |
| T39 / G06 | Injection | XSS text, formula =/+/-/@ after whitespace/control, malicious URL | Literal display/Sheets, safe CSV, no script/SSRF |
| T40 / G06 | CSRF/CORS | Cross-site mutation, missing token, GET write, bad Origin | Ditolak; same-origin valid request tetap bekerja |
| T41 / G06 | Caches | A logout → B login; PWA/HTML/RSC/API cache inspect; offline | Tidak data A tersisa, private no-store, hanya static shell cached |
| T42 / G06 | Export | Export snapshot, validate JSON/CSV/count/schema, download no-store | Data lengkap sesuai snapshot, no token; original/event exclusion dijelaskan |
| T43 / G06 | Delete keep files | Reauth + delete, verify all app-managed tabs/markers/control | App data cleared, originals/uploads/events utuh; unknown tabs warning |
| T44 / G06 | Delete trash DB | Confirm exact DB provenance, interrupted deletion, retry | Hanya DB masuk Trash, journal resumable, tidak recursive folder deletion |
| T45 / G06 | Partial deletion/revoke | Izin sudah revoked/Google unavailable/revoke fails | Partial status jujur, manual instructions, local access revoked, no false success |
| T46 / G06 | Retention | Expire sessions/terminal journals/logs/trash maintenance | TTL terukur, unknown ops dipertahankan aman, deletion reapplied to backups |
| T47 / G06 | Rate/dependency errors | 401/403/404/409/412/413/422/429/5xx/network/offline | Pesan/CTA tepat, retry bounded+jitter, no raw Google body |
| T48 / G06 | Manual edit mode | Pause/drain writes, reorder data/change header/invalid cell, resume | Validate first; invalid read-only; tidak write wrong row |
| T49 / G01+05 | Accessibility | Keyboard-only, screen-reader smoke, zoom200%, 360/768/1440 | Label/focus/trap/return, no page overflow, target44px, AA contrast |
| T50 / G01+05 | Motion/scroll | Reduced motion, native touch/wheel/anchors/browser find | Tidak transform/smooth scroll saat reduce; Lenis tak mengganggu app |
| T51 / G06 | Performance/quota | 5 akun/10 sesi fixture standar, warm/cold separate | p95/read/write & request counts tercatat sesuai target PRD; no per-row calls |
| T52 / G07 | Brand/PWA | Ubah config nama/logo/accent, manifest, install/offline checks | Metadata/icon konsisten, workspace ID/file tetap, no private SW cache |
| T53 / G07 | Release hygiene | typecheck/lint/build/tests/dependency review/secret scan | Tidak secrets/test data nyata; blockers tetap terlihat; no deployment |

## Later-only tests (bukan syarat mengimplementasikan later sekarang)

L01 incremental Calendar sync nextPageToken/nextSyncToken dan invalid token410 → full resync cache, tidak delete events. L02 native Picker tidak diaktifkan selama no-browser-token tetap. L03 large uploads/recurrence editor/guests hanya diuji setelah scope disetujui. Fitur ini tidak boleh muncul sebagai sukses palsu di MVP.

## Budget dan cara ukur

Target dari PRD: cached UI reaction <100ms; warm API read p95≤2,5s, write confirmed p95≤4s. Catat queue time vs Google latency; jangan memasukkan optimistic UI sebagai write latency. Ukur ≥30 samples steady state pada simulator dan live samples secukupnya quota dengan interval; laporkan sample size. Request budget overview≤3 read, task edit≤2 read+1 batch write steady state, pengecualian refresh/recovery terpisah.

Tidak ada klaim mampu 1.000 pengguna hanya dari lima akun. Ukur payload, per-project quota headroom dan backlog; latency gagal → optimasi batch/cache/lazy atau batasi kapasitas beta secara eksplisit. Jangan hapus fitur P0 untuk menyembunyikan kegagalan.

## Severity dan exit criteria

- Critical: data lintas akun, token bocor, data loss/overwrite/duplicate effect pada retry, delete original, unauth mutation. Semua Critical = FAIL dan hentikan live write.
- High: setup stuck tanpa status recovery, wrong timezone dates, inaccessible core action, broken export/deletion. Selesaikan sebelum G06 PASS.
- Medium/low: polish dengan workaround jelas dapat dicatat; tidak boleh dipakai untuk menurunkan scope aksesibilitas/data integrity.

G06 membutuhkan semua P0 sesuai scope PASS, live Google evidence jelas, tidak Critical/High terbuka dan perf measured. BLOCKED bukan PASS. G07 dapat selesai sebagai release preparation dengan blocker deployment preview transparan. Actual Vercel multi-instance/cookie/domain/runtime test harus lulus sebelum production launch setelah deployment diizinkan tersendiri.
