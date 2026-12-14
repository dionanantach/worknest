# Feasibility spike — sesi server dan writes multi-instance

**Status: dirancang, belum dijalankan.** Wajib pada fase 02 sebelum live core writes. Tujuannya membuktikan jalur aman di arsitektur Next.js/Vercel tanpa memindahkan data workspace dari Sheets. Tidak ada deploy/resource cloud baru dalam paket dokumentasi ini.

## Pertanyaan yang harus dijawab

1. Bisakah opaque browser session mengacu credential vault server, dengan reconnect/revoke/logout lintas instance dan tanpa token bocor?
2. Bisakah concurrent requests dari banyak instance hanya menghasilkan satu Google write aktif per workspace, termasuk crash, retry, expired lease dan unknown outcome?
3. Bisakah setup/upload diulang tanpa menggandakan file ketika Google sudah commit tetapi app kehilangan respons?
4. Berapa latensi, request count, biaya kontrol minimum dan kapasitas beta yang realistis? Adakah primitive yang belum dipilih sehingga klaim keamanannya belum sah?

## Lingkungan dan batas pelaksanaan

- Dua akun Google uji berisi data sintetis, OAuth client development terpisah, Sheets/Drive/Calendar APIs enabled. Jangan gunakan akun/file kerja BPS.
- Dua atau lebih proses Next.js/server dengan session vault/control store yang sama, tanpa shared memory. Terminate/restart proses satu per satu. Gunakan per-process identifier di log aman.
- Dependency simulator/fault proxy untuk menunda commit/response secara independen, inject 429/5xx, duplicate delivery dan crash. Simulator harus mencatat waktu submit, apply, response dan jumlah effect.
- Uji mock deterministik boleh dijalankan tanpa Google credentials, tetapi G02 integrasi Google memerlukan test akun nyata. Platform multi-instance Vercel final membutuhkan preview yang diotorisasi terpisah; **jangan deploy dari prompt 02 atau 07**. Hasil lokal dua proses bukan bukti platform Vercel sudah diuji.
- Target awal 1–2 hari kerja sebagai timebox diagnosis. Timebox habis bukan PASS; output bisa BLOCKED lengkap dengan bukti.

## Kandidat kontrol server yang dievaluasi

Baseline: opaque session + encrypted token vault, transactional/atomic metadata journal, serta executor serial durable. Provider belum dipilih. Boleh mengevaluasi managed store/queue/actor dengan akses server; itu bukan DB produktivitas pengganti. Dilarang memakai Supabase sebagai workspace DB.

Bandingkan setidaknya satu kandidat nyata dengan kontrak ini: atomic create-if-absent/CAS, durable state, encryption/secret handling, TTL yang dapat dipastikan, revocation latency, pemisahan env, data residency/cost, dan serial execution semantics saat worker crash. Evaluasi dapat read-only sebelum resource berbayar diputuskan. Jika membutuhkan full mutation payload durable, ajukan perluasan privacy scope lebih dahulu; baseline journal hanya metadata.

**Kandidat yang tidak cukup:** process-local mutex; lock di sel/Settings/appProperties; version read-then-write saja; UUID tanpa dedup journal; Redis-style TTL lease tanpa stale writer control; serverless background promise setelah response; queue at-least-once tanpa reconciliation. Fencing token tidak bisa dijadikan bukti aman jika Sheets tidak menguji token tersebut.

## S1 — token/session vault

Implementasikan hanya vertical slice auth/session/credential repository, menggunakan mock dahulu lalu development OAuth yang tersedia.

| Percobaan | Hasil wajib |
|---|---|
| Login lalu inspect cookie, browser storage, network, rendered HTML/RSC, JS bundle | Cookie hanya opaque ID; tidak access/refresh token atau encryption key di browser |
| ID token salah issuer/audience/expiry/nonce, state replay, bad redirect | Ditolak tanpa sesi, code/verifier tidak terekam log |
| Satu session dipakai proses A/B lalu A dihentikan | B tetap membaca sesi/credential yang sah, tidak bergantung memori A |
| 20 API requests memerlukan refresh bersamaan pada simulator | Satu refresh lane aktif; latest credential version terpelihara; null refresh_token tidak menghapus token lama |
| Revoke/logout-all saat refresh tertunda | Late refresh tidak menghidupkan sesi/credential yang sudah dicabut |
| invalid_grant/Testing 7 hari/denied Calendar | Reconnect tepat; core tetap tersedia ketika Calendar ditolak; tidak infinite retry |
| Encryption key rotation + server restart | Ciphertext lama dapat dimigrasikan dengan key version terkontrol; key tidak masuk logs |
| Steal/replay cookie sesudah logout, expiry idle/absolute | Sesi revoked ditolak oleh kedua proses |
| Vault unavailable | Fail closed, tidak fallback token browser/Sheets |

S1 PASS: semua kasus punya evidence redacted; cookie-size <1 KiB target karena ID saja; session revocation diketahui kedua proses pada request berikut, bukan tergantung cache stale. Credential at-rest terenkripsi dan tidak ditemukan token di hasil inspeksi. Jangan menyimpan cookie login sebagai fixture publik.

## S2 — koordinasi dan unknown outcome

### Counterexample yang wajib diperagakan dahulu

Pada simulator, A membaca version 1; B membaca version 1; keduanya menulis version 2 dengan nilai berbeda. Tunjukkan bahwa read-version+batch saja dapat kehilangan update. Kemudian tunjukkan lease expiry: A tertunda sebelum call, lease berakhir, B menulis, A lanjut menulis. Lock TTL tidak cukup. Simpan trace untuk alasan keputusan.

### Matriks pembuktian solusi

| Kasus | Stimulus | Expected result |
|---|---|---|
| Same intent | 20 requests operation_id/hash sama dari A/B | Satu efek domain, operation result sama; duplicate delivery tidak append ulang |
| Key collision | operation_id sama, payload berbeda | 409 IDEMPOTENCY_MISMATCH tanpa Google write |
| Stale edit | Dua edit task expected_version=1 | Tepat satu commit ke v2; lainnya 409 dengan latest; tidak silent last-write-wins |
| Different targets | Dua task berbeda dalam workspace sama | Keduanya tersimpan serial, tidak row map stale |
| Focus capacity | Empat add focus bersamaan untuk tanggal sama | Tepat tiga slot; satu rejected; slot dan order unik |
| Response lost | Google commits, response ditelan | Marker/read-back mengembalikan hasil yang sama; tidak second mutation |
| Apply delayed | Google belum apply, proxy timeout, commit datang kemudian | Workspace freeze/checking, tidak successor/retry yang mendahului late commit |
| Crash after apply | Kill A sebelum journal committed | B reconcile marker setelah memastikan A/in-flight terminal; tidak append duplicate |
| Crash before submit | Kill A sesudah journal pending | Tidak mengira sukses; intent dapat dikirim ulang hash sama setelah bukti tidak ada in-flight |
| Lease expiry | A pause melampaui TTL lalu resume | A tidak boleh mengirim stale call setelah B; jika primitive tak bisa membuktikan ini, FAIL |
| Google call hangs | No terminal response/proof | Lane tetap blocked; availability dikorbankan, tidak unlock by timer saja |
| Control outage | CAS/queue/vault gagal | Tidak ada write langsung bypass coordinator |
| Cross-account | Tukar ID task/op/file/spreadsheet A↔B | 403/404 tanpa bocor metadata akun lain |
| Manual edits | Pause edit mode, reorder row/header, duplicate ID | Index di-rebuild; invalid schema read-only; tidak write salah baris |

Jalankan 100 iterasi race deterministik di simulator, dengan seed yang direkam. Live Google cukup batch kecil (misal 2–5 operasi per kasus inti) di bawah quota, bukan 100×20 request burst. Hitung efek dari data final dan ActivityLogs, bukan hanya HTTP status. Multi-process test hanya sah jika log membuktikan operasi menyentuh setidaknya dua proses.

**S2 PASS:** tidak ada lost update, duplicate domain effect, ghost success, cross-account leak atau stale write di matriks; contract executor terdokumentasi. Fault simulator saja tidak cukup membuktikan provider; sertakan primitive/documentation provider yang dipilih dan uji fault terhadap adapter nyata. Bila terminal in-flight tidak dapat diketahui secara aman, lane tetap frozen dan gate FAIL/BLOCKED sampai desain diputuskan. Jangan berjanji recovery otomatis dalam waktu tertentu jika bergantung sistem eksternal yang unknown.

## S3 — provisioning dan sagas

Jalankan dua first-login request; hentikan proses setelah folder dibuat, spreadsheet dibuat, tab setengah siap, headers terisi, ready belum dipersist. Retry memakai stable setup marker. Harus resume file yang sama. Rename/move file lalu login perangkat kedua tetap menemukan ID.

Untuk native spreadsheet create yang kehilangan respons, jangan pre-generate ID Sheets: Google tidak mendukungnya. Uji marker search dengan pagination, delayed visibility dan multiple candidates. Bila tidak ditemukan segera, setup tetap ambiguous, tidak buat spreadsheet kedua. Folder/binary upload boleh memakai generated ID bila API mendukung dan adapter membuktikannya. [Drive create/ID limitation](https://developers.google.com/workspace/drive/api/guides/create-file).

Uji upload commit→metadata fail, event commit→link fail. Retry melanjutkan link, bukan upload/create lagi. Existing original tidak dihapus sebagai kompensasi. Jika duplicates ditemukan karena operasi terdahulu, tampilkan recovery, jangan memilih atau menghapus otomatis.

S3 PASS: normal repeated login/parallel login tepat satu workspace; setiap failure dapat resume atau berhenti aman dengan status jujur; tidak ada data di-clear. Tidak perlu berpura-pura semua ambiguous failure otomatis pulih.

## S4 — performa dan target Vercel

Ukur cold/warm login, fetch overview, save task, refresh token, queue wait dan error recovery. Catat node/library version, region test, 5 akun/10 sesi target, bytes payload, p50/p95 dan Google calls per action. Ukur 1.000 task lalu batas lebih besar dalam simulator. Request budget sasaran: overview warm ≤3 Google reads; task edit ≤2 Google reads +1 Sheets batch write di steady state (exclude refresh/reconcile). Jika gagal, optimasi sebelum menaikkan batas.

Dokumentasikan compatibility Vercel: state di external service, callback domain tetap, HTTPS cookie, tidak local filesystem/memory lock, executor tidak bergantung request hidup panjang, timeout behavior dan event delivery semantics. Jangan mengasumsikan Vercel satu instance, satu region atau request background selesai otomatis. Version/plan limits harus diperiksa implementer saat implementasi.

Tes platform yang ditunda sampai deployment preview diotorisasi: concurrent requests nyata ke ≥2 instance, forced process termination/provider faults sejauh platform mendukung, preview env isolation, cookie/redirect dan PWA headers di host preview. Semua ini **release blocker**, meskipun G02 local integration PASS. G07 dapat menyatakan “siap untuk controlled preview”, tidak “production verified”.

## Output dan keputusan

Hasil implementasi kelak: `docs/spike-results.md` berisi tanggal, kandidat/provider/biaya yang diketahui, threat model, kontrak adapter, diagrams state machine, trace redacted S1–S4, test commands, hasil PASS/FAIL/BLOCKED, residual risk dan ADR. Jangan menulis hasil seolah dijalankan ketika credential/provider belum tersedia.

Keputusan GO untuk fase 03: S1–S3 PASS dengan live test minimal dan provider adapter terpilih, S4 target lokal terukur, risiko platform preview tetap dinyatakan. NO-GO: jangan live writes; perbaiki coordinator/session atau minta keputusan infrastruktur spesifik. Mengganti workspace DB bukan tindakan otomatis dari spike.
