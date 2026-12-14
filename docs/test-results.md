# Hasil pengujian Personal Workspace

1 Desember2026. Hasil aktual dipisahkan dari model/fault injection. Sumber status gate adalah phase reports; dokumen baseline TEST_PLAN tetap spesifikasi. D15 memperbarui skenario lokal T51 ke dua akun Google/10sesi, tanpa mengubah keamanan/concurrency atau klaim lima akun.

| Tes | Bukti dan cakupan | Status lokal |
|---|---|---|
|T01–T17|Lihat phase-reports/02, spike-results dan evidence02:OAuth dua akun, real Neon primitives/refresh/session/multi-process Google; counterexample+fault simulator berlabel sendiri|PASS dari G02|
|T18–T23,T48|phase-reports/03:real core CRUD/idempotency/stale writes/focus/manual pause/reorder/repair; error UI+fault fixtures|PASS dari G03|
|T24–T34|phase-reports/04:Calendar/Drive actual CRUD/412/upload/sagas/hash/native UI; protected account switches;06HTTP IDOR regressions|PASS dari G04 dan06|
|T35–T38,T49–T50|phase-reports/05,06production browser:real productivity/theme/feedback; deterministic date tests; loaded responsive a11y/keyboard/reduced motion|PASS|
|T39|06securityHTTP+production browser stored literal Notes;06export columns actualGoogle+CSV Unicode unit|PASS|
|T40|06securityHTTP CSRF/Origin/CORS/GET-write rejection; same-origin login303 under production CSP|PASS|
|T41 sebelum PWA|G04real account-switch/logout late response tests;06production browser private no-store, no local/session storage/SW/cache; PWA recheck diwajibkan G07|PASS sebelum PWA|
|T42|06export-google-live.json,06export-columns-google-live.json:actual ZIP roundtrip/count/schema, no-store, two-account isolation, extra-column+CSV|PASS|
|T43|06delete-keep-control-live+source-live;14tab blank, oldDB kept/markers detached, unknown _Spike and original bytes/folders hash; Calendar native+06calendar-preservation actual hash|PASS actualGoogle|
|T44|06delete-trash-crash-live+source-live:exact app-created DB Trash, real SIGKILL after durable cleanup, control-only resume, revoke200, independent source checks; exact synthetic DB restored for inspection|PASS actualGoogle|
|T45|Actual revoke200/disconnect control and after-consent hashes; real Neon synthetic upstream403/unknown/provider failure24h. No claim Google outage occurred naturally|PASS actual+explicit fault fixtures|
|T46|06google-retention-live;06neon-retention-live; local-backup/operational-log units; development maintenance first tick2ready workspaces; suspended-host schedule reserved for release|PASS local execution; hosted scheduling untested|
|T47|Google adapter reason allowlist/read retry bound/no mutation retry unit3groups; existing401/403/404/412/429/5xx/offline fault tests and safe UI; actual HTTP validation/status isolation|PASS fixtures + actual integration paths|
|T51 D15|2Googleaccounts/10sessions,1000tasks/100projects/200notes/200docs each;30read+30write/account;6coldNext processes;30cached nav samples|PASS measured local scenario|
|T52/T53 final|G07 belum dimulai pada penulisan awal hasil ini; lihat phase-reports/07 setelah gate06 ditutup|PENDING G07|

## Commands fase06

Semua Google/Neon scripts memakai `node --env-file=.env.local scripts/<nama>.mjs`; .env lokal privat tidak disalin ke report. Nama scripts: google-export-verify, google-export-columns-verify, neon-lifecycle-model-verify, neon-retention-verify, google-retention-verify, google-trash-crash-verify, verify-trash-source-readback, google-disconnect-verify (lalu --after), google-calendar-preservation-verify, google-performance-verify --samples=30, production-cold-read-verify, security-http-verify, security-browser-verify, live-secret-boundary-verify (PW_EVIDENCE_PHASE=06). Uji destructive one-shot tidak dijalankan ulang setelah hasilnya PASS.

`npm run test:spike`:38groups PASS sebelum final report, semua fixtures sintetis; broker test harus dapat listen127.0.0.1. Sandbox listen EPERM awal diselesaikan dengan authorized local execution. `npm run typecheck`, `npm run lint`, `npm run build` PASS; build produksi lokal dismoke di127:3001. `npm audit --json`:0vulnerabilities. `node scripts/check-boundaries.mjs`, `npm run verify:originals` PASS. Prototype regression tambahan dan final source checks dicatat di phase report.

## Batas evidence

Model tidak mengganti Google actual; P0 fault injection sengaja memakai upstream fixtures dengan actual service/control bila relevan. Actual Vercel preview/multi-instance/HTTPS/callback/timeouts serta hosted retention scheduler belum diuji karena deploy tidak diizinkan. Tidak ada deployment/push/publication/paid resource/BPS data/original deletion.


### D53 — 3 Desember 2026

103spike testsPASS (termasuk5navigation model); typecheck/lint/build/boundariesPASS.14kelompok actual-app history flowsPASS, including12menus desktop/mobile and nested Drive/source/cursors/pagination, Calendar linked-target/date, Project/Settings tabs, retained Task/Note draft, search replace/scroll. Productivity HTTP mocked,0commands/Google writes. See history-navigation-ui.json and phase-reports/05.md D53 for scope/limits.
