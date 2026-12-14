# Fase02 — hasil feasibility spike

30 November2026. **G02 PASS untuk integrasi development lokal / GO fase03.** Ini bukan verifikasi platform Vercel atau izin deploy. Semua data domain yang disentuh sintetis; dua akun Google yang disetujui pemilik. Tidak ada broad Drive/Sheets scope, publikasi, billing, team/Rust atau DB produktivitas alternatif.

## Provider dan kontrak

Neon Free primary Postgres, AWS Singapore (ADR0003). Runtime memakai HTTP driver1.2.2; Google OAuth `openid-client`6.9.1, Next16.4.6, Node24.11.0. Encrypted token vault, HMAC session hashes, pointers dan metadata journal saja. Kunci hanya server lokal0600. Migrasi ciphertext disetujui pemilik dan benar-benar dijalankan. SQLite adalah proof/backup lokal, bukan fallback runtime.

Persistent lane diklaim atomik melalui transaksi/row lock SQL; tidak lease TTL. Capability hash membatasi submit/finish ke executor pemilik. Same key/hash replay status; hash berbeda409. Setiap write menunggu claim+durable submitted sebelum Google; diketahui terminal baru journal selesai dan lane dibuka. Unknown/timeouts/hang tidak di-retry dan membekukan lane. Google tidak memeriksa SQL fencing token: desain sengaja mengorbankan availability bila terminal proof belum ada.

Proof fault lokal tidak menerima oracle boolean dari client: supervisor mengamati **actual child exit**. Pending-only stage membuktikan belum submit karena protokol melarang Google call sebelumnya; submitted+positive Google operation marker sesudah actual exit membuktikan commit. Tidak memakai absence marker/timeout sebagai proof. Supervisor test memegang capability awal; tidak ada recovery endpoint publik. Unproven unknown tetap frozen, tanpa janji recovery otomatis dalam waktu tertentu. Vercel forced-termination proof masih harus diuji pada preview terotorisasi; jangan memakai hasil proses lokal sebagai klaim host.

## Hasil S1–S4 dan bukti

| Bagian | Yang benar-benar dijalankan | Hasil |
|---|---|---|
|S1 OAuth/session/vault|Dua actual Google Authorization Code logins/consent identity+drive.file, signature OIDC; actual Neon vault dan runtime routes; dua proses Next production lokal membaca sesi sama, SIGKILL salah satu, survivor tetap sah; logout replay rejected; real-secret-value scan cookie/storage/HTML/network/public JS|PASS lokal: `02-two-next-servers.json`, `02-neon-runtime-live.json`, `02-neon-vault-live.json`|
|S1 attacks/lifecycle|Actual openid-client verifier dengan signed ephemeral synthetic JWT issuer/aud/exp/nonce/signature/state attacks; remote once-only pending; actual callback wrong-state/replay/returnTo rejection; remote login completion account mismatch/session rotation; remote delayed refresh/revoke, invalid_grant, key rotation/new-key-only restart, tamper, idle/absolute expiry, injected outage|PASS; `02-principal-validation.json`, `02-neon-security-faults.json`, `02-test-output.txt`. Adversarial JWT/upstream responses sintetis, bukan memalsukan Google grant|
|S1 refresh|20requests lewat dua independent processes **per akun**, dua akun actual Google; tepat satu Google refresh/account, credential revision maju, offline token dipertahankan|PASS `02-google-refresh-live.json`;~1.3s/~1.2s batch|
|S2 races|100seeded simulator races dan100real Neon two-process races; actual Google scratch stale version200/409, duplicate intent one effect/replay, mismatch409, akun kedua unchanged|PASS `02-counterexamples.json`, `02-neon-control-live.json`, `02-google-live-races.json`|
|S2 faults|Actual Neon+Google scratch delayed submit melampaui simulated1s lease, successor frozen; lost response after commit+SIGKILL+positive-marker reconcile; pending-before-submit SIGKILL stage proof; real adapter injected control outage no bypass|PASS `02-neon-google-faults.json`. Delay/response-loss stimulus via IPC, bukan mengklaim Google outage nyata; unknown tetap frozen|
|S3 normal|Actual Google creates dua synthetic workspace terpisah,14headers+System+Settings verified; repeated parallel ready setup no create; real Drive rename+move lalu verify ID/schema dan restore nama/parent|PASS `02-google-provision-live.json`, `02-workspace-validation.json`, `02-google-pointer-stability.json`|
|S3 failure/resume|Actual provisioning implementation+remote Neon+independent workers: parallel first setup satu DB; actual SIGKILL setelah setiap completed step lalu restart resumes total3creates; lost response pada folder/attachments/nativeSheet/schema dan existing candidate freeze, retry0creates; complete pagination/repeated-token/header/future-schema/missing/403/trash tests terhadap actual parser/repository dengan synthetic upstream|PASS `02-neon-provision-faults.json`, `02-test-output.txt`. Google fault responses sintetis; actual normal Google evidence terpisah. Tidak menghapus original atau clear tab rusak|
|S4|5 actual Google scratch saves:1read+1batch write/action;5reads/5writes, request1560B,response1489B; p50~1150ms,p95~1343ms, queue p95~126ms.20status samples dua Next processes; complete1000/5000task parser benchmark;5principals/10sessions mock broker|PASS spike budget; `02-google-performance.json`, `02-two-next-servers.json`, `02-full-task-fixture-performance.json`, `02-model-performance.json`. Bukan angka full domain CRUD/overview/cold OAuth atau beta capacity promise|

## T01–T17

|ID|Bukti utama / batas cakupan|Hasil lokal|
|---|---|---|
|T01|Actual dua Google logins, dua Next processes+Neon, process death survivor|PASS|
|T02|Real verifier adversarial JWTs; actual callback wrong state/replay/redirect, opaque pending exactly once|PASS|
|T03|Actual credential-value scan HTML/network/bundle, cookie43B opaque Secure/HttpOnly/Lax, local/session/IndexedDB empty; callback logging disabled|PASS|
|T04|Actual Google refresh20requests/2processes/account, two accounts|PASS|
|T05|Actual remote service delayed synthetic refresh vs revoke; no late CAS resurrection; logout runtime replay|PASS|
|T06|Actual remote idle24h/absolute7d, rotation rejects old session, logout/all via revoke|PASS|
|T07|Remote AES tamper, AAD binding, key rotation/restart, injected vault outage fail closed|PASS|
|T08|Actual drive.file native create/read/write on two accounts; no broad Drive/spreadsheets/Calendar grant|PASS|
|T09|Actual Google normal two accounts, parallel ready checks; fresh first setup actual remote two-process race with synthetic Google|PASS|
|T10|Actual remote per-step SIGKILL resume, unknown creates freeze; Google normal schemas actual|PASS|
|T11|Actual Google rename/move preserved pointer; actual repository pagination + pointer error statuses with synthetic transport; existing candidate never auto-create|PASS|
|T12|Actual Google headers/System validation; parser reorder/missing/duplicate/UUID/future schema rejection with synthetic corruption|PASS|
|T13|100simulator+100Neon races; actual Google stale version conflict|PASS|
|T14|20same-intent simulator, remote unique claim, actual Google duplicate replay/count; payload mismatch409|PASS|
|T15|Actual Google commit marker after lost response+actual process exit, no second mutation; pending until known|PASS|
|T16|No TTL takeover; paused worker blocks successor; pending-stage+exit and submitted positive-marker+exit proof in local harness|PASS lokal, host preview unresolved|
|T17|Actual store injected unavailable before claim =>0Google calls; existing SQLite/Neon crash durability and duplicate replay|PASS|

## Perintah dan verifikasi

`npm run test:spike` (12groups pada regression sebelum benchmark; benchmark tambahan1group PASS), `npm run lint`, `npm run typecheck`, `npm run build`, `npm run verify:originals`, `node scripts/check-boundaries.mjs`: PASS. Command output ada di evidence. Semua `scripts/neon-*.mjs` dan `google-*-verify.mjs` dipanggil eksplisit dengan `node --env-file=.env.local`, stdout redacted; jangan menjalankan ulang migrasi/provisioning legacy hanya untuk mengulang bukti. `check-live-readiness` sekarang presence-only, bukan pengganti gate.

S3 uploads/events saga adalah G04: model preparation ada, live belum diklaim. Login cold OAuth manusia tidak dibenchmark berulang; ukur pada flow implementasi bila relevan. Requests memakai bound ranges/field masks dan sampel kecil, bukan100Google race bursts.

## Risiko dan tindak lanjut

- Unknown writes dapat freeze tanpa batas waktu sampai terminal proof; tidak exactly-once global, tidak concurrency manual Sheets yang mengabaikan mode pause. Fase03 wajib memakai protocol ini untuk setiap core write.
- Actual Vercel multi-instance/HTTPS callback/cookies/header/timeouts/env isolation belum diuji, release blocker; no deploy authorization.
- Neon Free history6h dan deleted-project recovery7hari diverifikasi dokumentasi resmi/console (ADR0003); tidak additional snapshots. Restore control harus reapply revocation/deletion sebelum traffic. Retention cleanup implementation diuji G06; tidak mengklaim erasure Google history.
- Calendar API/grant belum ada; G04 memerlukan konfigurasi/consent owner terpisah. Google Testing offline grant expiry memerlukan reconnect, bukan infinite retry.
- Domain task CRUD/Focus/UI persistence belum fase02. Fase03 dimulai sesudah gate ini, bukan mengklaim prototype sudah persistence MVP.

**GO fase03 untuk aplikasi lokal.** D13 melanjutkan tanpa konfirmasi rutin; tidak ada keputusan Sheets/scope yang diubah.
