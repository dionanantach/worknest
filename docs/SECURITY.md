# Security, Privacy & Data Lifecycle

Baseline teknis, bukan audit keamanan yang sudah selesai atau nasihat hukum. Model ancaman: akun lain mencoba menebak ID, CSRF/XSS, token bocor, perangkat bersama, stale writes antarinstance, izin Google berubah, file/source terhapus, dan agent mengunggah data sensitif. Tidak ada data BPS sungguhan dalam development/test/demo.

## Izin Google minimum

Tabel diperiksa terhadap dokumentasi resmi pada 30 November 2026. Status/grant aktual tetap dicek pada akun dan consent console saat implementasi.

| Kebutuhan | Scope tepat | Waktu meminta / konsekuensi penolakan |
|---|---|---|
| Login | `openid email profile` | Sign in; gagal login tidak mendapat sesi workspace |
| DB Sheets + app Drive files | `https://www.googleapis.com/auth/drive.file` | Sebelum setup workspace; jika ditolak, setup berhenti, bukan workspace palsu |
| Calendar primary owned events | `https://www.googleapis.com/auth/calendar.events.owned` | Saat Connect Calendar; ditolak tidak memblokir Tasks/Notes |
| Calendar read-only/multi-calendar later | `calendar.events.owned.readonly` / `calendar.calendarlist.readonly` bila dibutuhkan | Tidak diminta dalam MVP baseline; ADR scope tambahan dahulu |

Sheets mendukung `drive.file`, yang membatasi akses pada file yang digunakan/diberikan ke app, bukan seluruh Drive. Scope Sheets berlaku pada file, bukan tab. Jangan menambahkan `spreadsheets`, full `drive`, `drive.readonly`, `drive.metadata.readonly` atau Calendar full-control untuk kemudahan browsing. [Sheets authorization](https://developers.google.com/workspace/sheets/api/scopes), [Drive authorization](https://developers.google.com/workspace/drive/api/guides/api-specific-auth).

Calendar events.owned memungkinkan event di kalender milik user; aplikasi tetap membatasi MVP ke `primary` di server. Scope bukan capability untuk mengelola calendar ACL atau semua kalender. [Calendar authorization](https://developers.google.com/workspace/calendar/api/auth).

File URL biasa tidak memberi per-file OAuth access. Native web Picker memakai access token browser, sehingga tidak masuk MVP ini. Bukan solusi aman membuat endpoint yang mengembalikan token hanya untuk Picker. [Picker](https://developers.google.com/workspace/drive/picker/guides/overview).

## Login, token dan sesi server

Rancangan wajib diuji di S1/G02:

- Authorization Code ditukar di server menggunakan library OAuth/OIDC terpelihara. Exact redirect allowlist, CSRF state acak sekali pakai, OIDC nonce, PKCE sesuai dukungan library/provider yang diverifikasi. Callback tidak memuat resource pihak ketiga dan tidak memantulkan code/error mentah.
- Validasi signature ID token melalui key provider, issuer, audience/client, expiry dan nonce. Bind akun ke issuer+sub; jangan menggabungkan akun berdasarkan email. Reconnect harus subject sama dengan workspace; account mismatch → batalkan reconnect dan jelaskan akun yang diperlukan tanpa membocorkan akun lain. [OIDC verification](https://developers.google.com/identity/openid-connect/openid-connect).
- `access_type=offline` untuk integrasi server berkelanjutan. Jangan `prompt=consent` setiap login; refresh token dapat tidak dikirim ulang. Jika token baru tidak berisi refresh_token, pertahankan yang lama dengan credential-version check, jangan overwrite null. [Web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server).
- Vault server menyimpan access/refresh token encrypted-at-rest dengan authenticated encryption, key version dan key di secret manager/env server yang terpisah. Secret tidak masuk Git/.env.example/client bundle. Rotasi key mendukung dekripsi versi lama saat migrasi terbatas dan re-encrypt; operator tidak mencetak token saat troubleshooting. [OAuth best practices](https://developers.google.com/identity/protocols/oauth2/resources/best-practices).
- Session cookie `__Host-pw_session`: random minimal 256-bit identifier, Secure, HttpOnly, SameSite=Lax, Path=/, tanpa Domain; hanya HTTPS production. Penyimpanan server hash token sesi; rotate setelah login/privilege change. Cookie tidak berisi credential Google, encrypted credential ataupun workspace payload.
- Baseline idle session expiry 24 jam, absolute expiry 7 hari; refresh rolling idle tidak memperpanjang absolute. Sesi berakhir → login ulang. OAuth credential lifetime terpisah; refresh token bukan jaminan abadi.
- Logout revoke sesi sekarang + clear client caches; “Logout semua perangkat” revoke semua sesi principal. Disconnect Google revoke provider grant dan delete token vault, invalidate sessions; file tetap. Refresh request concurrent dikoordinasikan dalam principal lane, credential version monoton; stale refresh tidak boleh menimpa revocation/credential baru.

External OAuth app berstatus Testing umumnya mendapat refresh token tujuh hari untuk scope workspace ini; pengecualian scope identitas saja tidak berlaku setelah drive.file. Handle `invalid_grant` dengan reconnect, bukan infinite retry. Public consent/verification tetap requirement release yang perlu dicek sesuai scope/audience. [Token expiration](https://developers.google.com/identity/protocols/oauth2#expiration).

Jangan gunakan encrypted all-token browser cookie sebagai shortcut tanpa evaluasi baru. Baseline opaque cookie + vault dipilih karena revokasi dan koordinasi lintas instance. Tidak ada token Google di localStorage, sessionStorage, IndexedDB, service worker, browser props/session JSON, query string, analytics, error monitoring atau support export. Authorization code lewat callback ditangani sekali server dan segera redirect ke URL bersih; jangan log callback query.

## Otorisasi dan isolasi

Setiap route/action memverifikasi sesi, principal, granted scope dan workspace binding. Client-supplied fileId, calendarId, entityId atau operationId tidak dipercaya. Spreadsheet ID diambil server; ID lain harus tercatat di workspace/operation app aktif dan Google authorization dicek. User A tidak dapat read/write/get operation/export/delete B dengan menukar URL, body, query, cookie atau cache key.

Mutations wajib POST/PATCH/DELETE, CSRF token sesuai session dan Origin/Host allowlist. GET tidak mengubah data. CORS same origin; jangan wildcard credentials. Jangan redirect returnTo ke domain arbitrary. Per-user/per-IP rate limiting mengurangi abuse; jangan satu global limiter yang mengungkap aktivitas akun lain.

Cache privat tidak lewat CDN publik; auth API `Cache-Control: private, no-store`, RSC/auth HTML juga jangan static-cache personal. In-memory client cache dibersihkan saat logout/switch/session-expired. PWA service worker hanya static shell/brand/icons/font; exclude `/api`, auth routes, authenticated HTML/RSC, Drive media, session data. Offline menampilkan “Hubungkan internet untuk membuka workspace”, bukan salinan privat pengguna terakhir.

## Input, file dan browser defense

- Server schema validation pada semua fields, batas panjang/row/payload, enum allowlist dan FK. Frontend validation hanya bantuan.
- Notes/log/title plain text escaped oleh renderer. Tidak raw HTML, executable Markdown atau arbitrary SVG upload. URL HTTPS, tanpa credentials, reject javascript/data/file; external links rel=noopener noreferrer. Server tidak fetch URL yang ditempel pengguna untuk mencegah SSRF.
- Formula injection: string literal di Sheets; JSON mempertahankan string; CSV prefix escape untuk `= + - @` termasuk setelah leading whitespace/tab/newline, quote CSV dengan benar. Uji payload multiline/Unicode, jangan sekadar menghapus tanda `=`.
- Upload max 3 MiB PDF/PNG/JPEG/TXT, validasi ukuran sebelum penuh dibaca, MIME/signature/extension konsisten; nama disanitasi untuk header/path. Simpan file di Drive, tidak execute/inline preview di domain app. Tidak mengklaim bebas malware tanpa scanner; aplikasi membuka file via Google Drive. Reject HTML/SVG/JS/ZIP/executable pada MVP.
- CSP sesuai Next/Motion tanpa memperlonggar ke wildcard; frame-ancestors membatasi clickjacking; Referrer-Policy mengurangi kebocoran URL; HSTS pada HTTPS production. Verifikasi kebijakan aktual, jangan menyalin header yang merusak runtime.
- Log hanya request ID, safe error code, lane operation status, latensi, count dan opaque account hash. Tidak note/title/calendar description, token, file bytes atau raw OAuth response. Evidence screenshot memakai akun/data sintetis.

## Penulisan, kegagalan dan recovery

Serial executor dan journal mengikuti ARCHITECTURE. App lock tidak mengunci Google Sheets UI. Batch atomic, expected_version, idempotency marker dan coordinator masing-masing berfungsi berbeda. Tidak ada istilah “exactly once guaranteed by Sheets”. Stale executor/unknown outcome memblokir writes; pengguna melihat status checking/pending dan dapat membaca data terakhir terverifikasi.

Jangan memulihkan akses 403 dengan membuat spreadsheet baru atau meminta full-drive scope. Bedakan session expired, consent revoked, file inaccessible, file trashed, schema corruption, quota, conflict dan dependency unavailable. Data draft dalam memori tab boleh dipertahankan agar bisa disalin; jangan menyimpannya otomatis ke storage perangkat.

## Ekspor pengguna

MVP menyediakan download ZIP berisi `workspace.json`, CSV per tab entitas, `manifest.json` (schema version, timestamp snapshot, timezone, counts, safe warnings), dan README export. Jangan menyertakan token/session/owner secret/control plane. File asli Drive tidak dibundel secara otomatis; Documents menyediakan URL/ID dan source type. Agenda tetap di Calendar; export workspace menyertakan relasi event dan menjelaskan bahwa salinan agenda/file asli dikelola melalui Google.

Export mengautentikasi user dan mengakuisisi snapshot barrier executor: drain writes, batch read konsisten secara aplikasi, validasi headers/counts, release barrier. Manual edits bersamaan di luar koordinasi tidak dijamin; deteksi fingerprint change → retry bounded atau beri warning/fail, bukan klaim snapshot konsisten. File dibuat server lalu di-stream langsung dengan no-store, bukan URL public permanen. Jika streaming/temp diperlukan, tmp dibersihkan selesai/failed; tidak ekspor ke Drive tanpa pilihan eksplisit. Test restore-format via validator offline, tidak mengklaim import UI sudah ada.

## Penghapusan dan disconnect: pilihan jelas

| Pilihan UI | Yang dihapus | Yang dipertahankan |
|---|---|---|
| Logout | Sesi saat ini/caches lokal | Workspace Drive dan grant/token server bila belum disconnect |
| Disconnect Google / leave app | Sesi, credentials, app control binding setelah revoke selesai | Spreadsheet, uploads, linked originals, Calendar events |
| Delete app data (default Keep my Drive files) | Seluruh metadata/data dalam DB workspace + kontrol server | Database file kosong/sanitized, uploads, external originals dan Calendar |
| Delete app data + trash workspace database | Sama, ditambah spreadsheet app-created dipindah Trash | Uploads, external originals, folder dan Calendar |

Langkah delete app data:

1. Reauth (auth age ≤10 menit), tampilkan akun/workspace dan ringkasan dampak, sarankan export, konfirmasi spesifik. Pilihan trash hanya spreadsheet dengan app-created ownership/provenance yang terverifikasi, bukan arbitrary file ID.
2. Freeze lane, drain/resolve in-flight operations; bila unknown jangan menghapus credential sambil write lama mungkin commit. Catat deletion journal resumable metadata tanpa isi produktivitas.
3. Dengan akses masih ada, hapus isi semua tab app-managed termasuk logs/settings/relations/system owner binding; tidak menghapus unknown user-added tabs tanpa preview/persetujuan khusus. Jika unknown tabs terdeteksi, beri warning bahwa user-managed data tidak termasuk deletion; pilihan trash database menghapus file tersebut secara reversible.
4. Untuk keep DB file: hapus app discovery markers (`pw_role`, `pw_workspace` dll), sehingga login kelak tidak mengadopsi DB kosong. Untuk trash DB: set `trashed=true` file tepat itu, jangan permanent delete. Verifikasi read-back/Trash status. Simpan status “Drive data cleanup complete” sebelum revoke.
5. Tidak recursive delete folder (bisa berisi original), tidak menghapus uploads atau file tertaut, tidak menghapus Calendar events. Database user-shared dengan akun lain tidak dapat dijanjikan private purge; jelaskan bahwa salinan/share yang dibuat di luar app berada di kontrol Google/user.
6. Revoke grant lalu hapus credential, semua sesi, binding dan cache/control metadata pribadi. Jika revoke gagal network, revoke akses lokal segera, simpan token terenkripsi hanya untuk retry revocation maksimal 24 jam dengan restricted access; setelah itu hapus token dan tampilkan instruksi cabut akses manual di Google. Jangan klaim provider revoke sukses jika belum.
7. Jika izin sudah dicabut atau file tidak dapat diakses, jangan klaim isi Drive telah dihapus. Hapus data server yang diminta, tampilkan daftar langkah manual dan status partial. Deletion page harus tetap dapat menunjukkan hasil aman tanpa mengekspos workspace orang lain.

Tidak ada delete original Drive di MVP. Later, tindakan tersebut harus terpisah per file dengan konfirmasi ownership dan tidak boleh menjadi efek samping unlink/delete account.

Membersihkan sel hanya menghapus data dari tampilan aktif spreadsheet; Google revision/version history, file di Trash, salinan/export user dan backup Google dapat masih menyimpan data lama. Jangan menjanjikan permanent erasure dari Google melalui opsi keep-file atau trash. UI harus menyebut batas ini dan memberi petunjuk penghapusan permanen melalui kontrol Google bila pengguna menginginkannya. Aplikasi tidak menjalankan permanent deletion otomatis.

## Retention baseline

Session sesuai TTL; OAuth pending 10 menit; known terminal mutation journal minimum 7 hari lalu metadata dihapus paling lambat 30 hari; unknown/pending tidak dihapus otomatis sebelum reconciled atau deletion selesai. Operational logs redacted maksimal 14 hari; provider backup ciphertext target expiry ≤30 hari setelah deletion, akses terisolasi dan tidak dipulihkan ke produksi tanpa reapply deletion. Aktivitas di Sheets 90 hari, soft-deleted rows 30 hari, maintenance terkoordinasi. Kebijakan backup/provider harus diverifikasi di G02 dan disetujui owner sebelum public release; bila layanan tidak bisa memenuhi baseline, gate gagal atau kebijakan harus direvisi eksplisit.

## Release security gate

Dua akun adversarial, CSRF, IDOR, session fixation/replay after logout, revoked grants, encryption/key rotation, token refresh race, stale executor, log redaction, PWA cache isolation, export/deletion, Drive originals preservation dan dependency audit harus mempunyai hasil nyata. Lihat TEST_PLAN. Tidak ada klaim “secure/production ready” hanya berdasarkan lint/typecheck.


## D25 explicit owner scope extension — metadata listing only

D25 memperbarui base drive.file listing restriction dengan optional https://www.googleapis.com/auth/drive.metadata.readonly untuk seluruh metadata file/folder akun terhubung. Diberikan hanya melalui CSRF/Origin-protected, same-binding incremental consent; scope actual diperiksa server sebelum mode all. Tidak full drive write, Drive content download, native Picker, browser token atau file delete permission expansion. App uploads/Sheets writes tetap menggunakan existing drive.file per-file Google authorization. Metadata-only credentials tidak dapat mengambil alt=media/export atau melakukan mutation melalui adapter. Editor dokumen Google dibuka sebagai official native link; capabilities user menentukan label, bukan janji grant edit terhadap file read-only. Workspace database menuju Account pause flow.

Status dibaca/tunda notification hanya memory, account-keyed component reset saat logout/switch/reload. Tidak private notification database/cache/SW/push/background scheduling. Semua evidence full Drive bersifat synthetic; actual broad grant pending owner dan tidak ada personal listing/content/screenshots. OAuth pending state test dibersihkan, existing user sessions tidak dicabut.


D26: notification read/snooze and custom name remain account-bound Settings in Sheets, saved through authenticated coordinated commands; no browser storage or alternate productivity DB. Notification IDs are compact nonsecurity identity hashes; no token/content persisted there. SSR theme read is React-cache scoped per render and uses existing server-only credentials. No preference cookie. Bulk Document deletion remains metadata soft-delete, Drive originals untouched.

D33 auth UI may display only authorized current credential.profile_email as requested identity label, never credential object/tokens. Mask account-label screenshots. Task deadlines are derived from account-bound Sheets snapshot and never stored in alternate DB/browser storage. Google event creation remains explicit existing Calendar service with task version checks, journal/idempotency and pending link recovery.


## D34 FINAL — Projects/quick-add polish and independent Drive identities

Owner explicitly corrected D30: cross-Drive access must NOT switch/logout workspace. Login workspace remains issuer+subject→one Sheets DB. Extra Drive identities are separately authorized metadata connections scoped to workspace owner+original session, never new workspace sessions or extra workspace databases. Documents now uses Sumber akun Drive + Tambah akun Drive, local disconnect with version/idempotency and known-commit UI; no workspace-logout link. Settings distinguishes Drive source management from workspace login. Upload remains active workspace Drive, disabled in secondary browse; Google editors open externally according to Google permissions. No cross-account copy/move/ownership or file writes added.

OAuth add flow reuses registered callback with independent encrypted pending purpose/PKCE/state/nonce and owner-session HMAC, select_account consent, openid/email/profile+drive.metadata.readonly only, include_granted_scopes=false. Verified Google claims derive a domain-separated credential key from owner+issuer+subject; completeLogin remains untouched for workspace/calendar/primary Drive. Success and rejected additional-consent callback preserve workspace session/receipt cookie; no logout/issueSession/credential overwrite. A changed/expired/logged-out workspace session or intervening lifecycle blocks attachment. Selecting workspace identity redirects to primary Drive permission guidance. Actual Google approval still requires owner interaction; no unverified warning bypass.

Existing Neon control provider expanded only by drive_connections identity/credential pointers, version/op marker and active state; credential envelopes still AES-GCM server-only. No file metadata/productivity content persisted there. SQL owner identity row-lock coordinates cap5, reconnect CAS, lifecycle exclusion and idempotent disconnect across instances. Source requests always owner-bound by opaque UUID, metadata-only wrapper disallows upload/media/export/Sheets/Calendar even if provider returns broader scopes. Active workspace DB direct-edit protection preserved across secondary view. Source switch clears path/list/cursor and aborts stale responses, state remains account-bound memory. Revoked extra credentials remain removable/reconnectable and do not affect workspace. Disconnect/delete workspace clears all extra credential envelopes under existing lifecycle lock; provider grants on extra accounts managed separately in Google. Existing base provider revocation semantics unchanged.

Apply control extension with node --env-file=.env.local scripts/apply-drive-connections-schema.mjs (already applied locally). This adds technical infrastructure only; no Sheets schema version/table/column migration. Lifecycle bootstrap now ensures pointer table exists before functions. No new dependencies/providers, deploy/push/sharing, user data deletion or real Google file writes.

Projects now uses AreaCards visual hierarchy with icon/status, area/title/description, due date, actual task/done/document counts, progress bar with right-hand percentage, aligned actions; existing commands/selection/reference guards retained. Quick add remains4real choices but now illustrated icon tiles with explanatory copy, native dialog/keyboard/backdrop dismissal. Font and app geometry retained.

Sources: Google OAuth web server authorization and OIDC reference (https://developers.google.com/identity/protocols/oauth2/web-server ; https://developers.google.com/identity/openid-connect/reference).

## D35 explicitly authorized individual original-file actions

Owner clarified that the new Drive file action must trash the original file. Existing Document Hub unlink/account lifecycle preservation rules stay unchanged. This new per-file action allows rename/Trash only, revalidates Google capability and owner-bound source, forbids folders/current workspace database, requires expected version and v2 ETag/If-Match plus persistent operation admission. General v3 browsing stays read-only. Explicit optional drive.metadata consent expands metadata management without full Drive content download; existing app-authorized files retain drive.file. Secondary upgrade must match existing issuer+subject and original owner session. Default extra connections remain read-only; native content editing occurs at Google. No permanent delete, recursive folder delete, cross-account move or alternative Notes DB. Ambiguous mutations freeze and require known-result recovery; no blind retry or new automatic-recovery claim. Keep sync is unsupported for the current Gmail OAuth setup and is not advertised as connected.

## D37 pencarian, rutinitas dan inspeksi arsip

Pencarian hanya snapshot akun aktif, tanpa indeks eksternal atau penyimpanan browser. Rutinitas disimpan di Sheets dan memakai validator, idempotency, expectedVersion serta coordinator existing; ambiguous write tetap pending/checking. Tanggal eksekusi ditentukan server dari zona waktu workspace. Sumber tidak tersedia/dibatalkan atau konteks diarsipkan menjeda aturan. Tidak ada background job/event Google otomatis.

POST /api/account/inspect-archive memakai autentikasi workspace, origin/CSRF, rate limit dan private no-store. ZIP maksimal 8 MiB; allowlist path tepat, maksimal 24 entri, total deklarasi ukuran 64 MiB; workspace JSON 32 MiB dan manifest 1 MiB. Hanya dua JSON diinflasi untuk validasi format/schema/header/count/state, tanpa ekstraksi filesystem. Respons hanya hitungan, benturan ID dan kecocokan ID workspace; kecocokan bukan bukti autentisitas. Isi arsip tidak disimpan dan tidak ada write produktivitas atau restore.

D54: user-authorized simple note typography uses limited text markup stored in existing content string. React renders only local fixed elements (strong/em/s/code/h4/ul/ol/li/blockquote); HTML, image and link syntax stay literal text. No raw HTML insertion, external content fetching or executable Markdown. Same server validator/10k limit/serial mutation/auth and export handling remain. View size/layout remains account-bound navigation memory, cleared by existing identity lifecycle.

D55 supersedes D54 editor UI: live Tiptap rich editing stores only allowlisted document JSON as a string in existing Sheets content, never raw HTML. Shared reader rejects unknown nodes/marks/attrs, depth>12 or >2500nodes; fallback is literal text. Static cards render fixed React tags. Link/media extensions disabled, clipboard paste reduced to plain text and no remote embeds. Existing10k server limit applies to serialized content; editor filters oversized transactions including paste. Editor lazy-loaded per active note, no provider service/account, no browser disk persistence. Server still authenticates/validates/serializes every save with existing expectedVersion/idempotency; rich JSON does not bypass any command boundary.

### D68 — Drive shortcuts and upload destinations

Shortcuts verify Google metadata through owner-bound source context before atomic Documents+Relations write. Source UUID is a pointer, not authorization; browsing always reauthorizes the source. No browser Google token, automatic sharing or secondary-account content grant. Typed relation mutation denied to generic client commands. Folder shortcuts open the authorized internal browser; file links use official Google viewer/editor and may require that service's sign-in. Upload parent capability/type/version is rechecked inside coordinator; selected parent included in hash/provenance and response validation. Parent version check is not an atomic CAS against external Google editors. Partial recovery verifies original workspace/operation/role and recorded parent, without repeat upload. Existing file size/type and no-private-cache boundaries remain.

### D72 — Google Tasks

Optional incremental scope https://www.googleapis.com/auth/tasks on workspace identity only. OAuth request retains expectedBinding even across session expiry; callback rejects account mismatch. No browser token/API calls. Tasks routes use existing reauthorization, CSRF, exact origin/host, workspace-key, private no-store and coordinator. Server selects linked remote IDs from authorized Sheets Relations; client cannot forge link metadata through generic commands. Reads do not automatically import/delete. Patch uses resource ETag/If-Match, expected local/Relation versions; two-sided conflicts require explicit user choice. Unsupported assigned/subtasks or oversize remote content fail without truncation. No deletion API exposed. Unknown insert or remote success followed by failed local commit freezes writes, with no blind retry or TTL takeover. Do not present known Google commit as complete sync before Sheets commit. Active Google Task copies remain after disconnect/delete unless user manages them in Google; account deletion must not imply remote Task deletion. Live consent/ETag/provider/crash behavior remains a gate distinct from mocked tests.

### D73 — Selected Drive folder Trash

One selected folder may be trashed only through explicit impact dialog/checkbox and server confirmFolderContents=true intent, existing owner/source authorization, canTrash, expected version+If-Match and durable operation lane. Server protects pointer sheet/folder/attachments plus actual sheet ancestors from bounded v2 parent references (root recognized via isRoot), fail-closed on missing/inaccessible/invalid chain. Only exact target PATCH, no recursive listing/delete or permanent delete. Google may implicitly trash descendants; UI explicitly warns of contents/shared access impact and directs restore to Drive. No client flag replaces server ancestry verification. External manual moves remain outside coordinator and cannot be promised atomic with the protection check. Document Hub unlink stays metadata-only. Existing additional-account management consent is required where scopes are insufficient.

### D82/D83 — Web Push dan thumbnail privat

Web Push bersifat opt-in/session-bound per perangkat. Hanya subscription terenkripsi, routing hash, versions dan operation/delivery receipts di kontrol Neon; payload generic tanpa judul/deadline/isi workspace. VAPID private key server-only; public VAPID application key bukan access credential Google. Worker tidak cache workspace/token/thumbnail dan mengabaikan external click URLs. Push yang sudah diterima provider tidak dapat ditarik kembali, sehingga banner selalu generic; server memeriksa sesi/lifecycle sebelum send. Expired sessions/revocation tidak memperoleh reminder baru. Delivery unknown tidak diretry otomatis. Retention mengikuti sessions+FK existing, bukan global cleanup baru.

Thumbnail proxy hanya provider-generated raster, bukan arbitrary URL/media passthrough: session/source/workspace binding, protected DB, strict provider host HTTPS/no redirect, content-type+signature check,1MiB/10s, no-store dan same-origin policy. Short-lived Google URLs/token tidak ke browser. Google grants tetap menentukan apakah thumbnail tersedia; metadata access tidak diperluas diam-diam. Tidak cache di service worker/Next image optimizer.
