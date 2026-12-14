# Architecture

Status: desain yang harus dibuktikan, bukan sistem yang sudah berjalan. Sheets per pengguna tetap primary workspace DB. Keputusan kontrol server menunggu [FEASIBILITY_SPIKE](FEASIBILITY_SPIKE.md).

## Batas sistem dan sumber kebenaran

```mermaid
flowchart LR
  B[Browser / PWA] -->|Opaque session + same-origin requests| N[Next.js server routes on Vercel]
  N --> A[Auth and authorization]
  A --> C[Minimal server control plane]
  N --> R[Workspace repositories and validation]
  R --> W[Serialized mutation executor]
  W --> S[Google Sheets per user]
  R --> D[Google Drive user files]
  R --> G[Google Calendar primary]
```

| Data | Authoritative | Catatan |
|---|---|---|
| Areas, Projects, Tasks, Subtasks, Documents metadata, Notes, DailyLogs, QuickLinks, DailyFocus, Reflections, Relations, ActivityLogs, Settings | Spreadsheet user | Tidak disalin ke DB produktivitas lain |
| File asli, upload, workspace spreadsheet | Google Drive user | Metadata hub bukan pemilik file; tidak public sharing |
| Event, recurring instances, event version | Google Calendar | Tidak dibuat tab Events authoritative |
| Credential, sessions, OAuth pending state, workspace pointer, provisioning journal, serialization/idempotency metadata | Server control plane | Minimal, terenkripsi, bukan Sheets; provider belum dipilih |
| Cache frontend | Memori browser per akun | Bukan sumber kebenaran, clear on logout |

Multi-user memerlukan partisi seluruh resource berdasarkan `(issuer, subject)`. Server menentukan pointer workspace dari sesi; client tidak boleh memilih spreadsheet ID untuk query/write. Workspace_id dari route hanya locator yang harus cocok dengan binding server.

## Lapisan implementasi

Next.js App Router + TypeScript strict, React client untuk interaksi, server routes untuk semua Google API. Route → session/CSRF/origin check → validated command/query → domain service → repository Google → structured response. Scope server-only jangan diimpor client. Gunakan API client resmi atau library yang terpelihara, dipilih/pin saat implementasi.

Modul domain tidak bergantung pada nomor baris Sheets. Repository membangun index ID dari read terbaru; header dipetakan berdasarkan nama dan sheetId stabil, bukan posisi tab. Jangan melakukan read satu baris per item. Route handler stateless; memori proses boleh optimasi non-authoritative, tidak koordinasi keamanan.

## OAuth dan sesi

Desain baseline memakai Authorization Code server flow, state/nonce dan PKCE lewat library yang diverifikasi. Server menukar code dan menyimpan token, browser hanya menerima session identifier acak. Identitas diverifikasi server dengan issuer/audience/expiry/signature/nonce dan subject; email hanya display. Google mendokumentasikan flow web server dan validasi OIDC. [OAuth web server](https://developers.google.com/identity/protocols/oauth2/web-server), [OIDC](https://developers.google.com/identity/openid-connect/openid-connect).

Scope matrix dan lifecycle mengikuti [SECURITY](SECURITY.md). Login identitas tidak cukup untuk workspace; `drive.file` diperlukan untuk DB. Calendar optional dengan incremental consent. Token refresh dikoordinasikan lintas instance, tidak mutex lokal. Auth/session cookie berisi Google token meski terenkripsi bukan baseline yang disetujui.

## Provisioning yang dapat dilanjutkan

Google Drive menyediakan metadata privat aplikasi `appProperties` yang dapat dicari; gunakan namespace stabil, role dan workspace UUID. Metadata bukan rahasia dan bukan lock/unique constraint. [Custom properties](https://developers.google.com/workspace/drive/api/guides/properties).

Rancangan state machine di kontrol server: `uninitialized → detecting → folder_known → sheet_known → schema_ready → ready`. Kondisi error: `needs_consent`, `ambiguous_create`, `multiple_candidates`, `missing`, `inaccessible`, `repair_required`. Satu provisioning key stabil per issuer/subject/environment.

1. Authorize principal; executor serial untuk subject memastikan dua first-login tidak bersamaan membuat workspace. Baca journal server dahulu.
2. Bila pointer ada, `files.get` verifikasi MIME, metadata workspace, akses user dan `_System`. Jika hilang/403/trash, jangan anggap “belum punya”. Tampilkan recovery.
3. Jika pointer tidak ada, cari app-visible files: `trashed=false` dan `appProperties has { key='pw_role' and value='database' }` plus namespace/environment. Gunakan `files.list`, field mask dan semua halaman; escape nilai query. Satu kandidat cocok diadopsi setelah schema/owner binding diperiksa; >1 diblokir untuk pemilihan, jangan merge/delete otomatis. [Drive search](https://developers.google.com/workspace/drive/api/guides/search-files).
4. Buat folder user via `files.create`, MIME folder, metadata `pw_app`, `pw_role=workspace-folder`, `pw_workspace`, `pw_env`. Buat folder `Files` dengan role `attachments`. Boleh menggunakan Drive generated ID untuk folder bila teruji. [Folders](https://developers.google.com/workspace/drive/api/guides/folder).
5. Buat spreadsheet menggunakan `files.create` dengan MIME `application/vnd.google-apps.spreadsheet`, parent folder, appProperties dan setup operation ID; inisialisasi tab lewat Sheets. `drive.file` diterima Sheets, tanpa full-drive/all-spreadsheets scope. [files.create](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/create), [Sheets scopes](https://developers.google.com/workspace/sheets/api/scopes).
6. Simpan returned fileId segera pada journal; cek lagi bila create respons hilang. **Drive pre-generated IDs tidak mendukung pembuatan Sheets native.** Jangan menganggap retry create dengan deterministic ID valid. Pada ambiguous spreadsheet create, cari marker operation dan tunggu rekonsiliasi; jika belum pasti, freeze setup dan tawarkan pemeriksaan, bukan create baru otomatis. [Generated IDs limitation](https://developers.google.com/workspace/drive/api/guides/create-file).
7. Buat tab, header, `_System` dan Settings default secara idempotent; existing tab tidak di-clear. Perubahan satu spreadsheet memakai batchUpdate dengan marker operation. Baca ulang dan verifikasi; schema_version ditulis terakhir bersama langkah final yang valid. Setup parsial melanjutkan tab yang hilang, bukan menimpa data.
8. READY setelah header/hash/schema/pointer/account binding benar. Nama dan lokasi file boleh berubah tanpa mengubah identitas. Folder tidak dipindah balik diam-diam.

Reconnect ke OAuth client/project baru tidak dijanjikan otomatis menemukan file lama. AppProperties/per-file authorization dan binding perlu migration/recovery terencana. Copied spreadsheet bukan otomatis workspace kedua; import/restore copy later melalui validasi manual.

## Write concurrency dan idempotency

Google `spreadsheets.batchUpdate` menyatukan update dalam satu request secara atomik, tetapi concurrent collaborators dapat mengubah hasil. Atomic batch tidak menyediakan CAS atas row version atau lock antarserver. [batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate).

Kontrak yang harus dipenuhi sebelum live write:

1. Client membuat `operation_id` UUID sekali per intent, mempertahankannya pada retry; server binding key = subject/workspace/operation_id, dengan canonical request hash, schema version, type, target_id, expected_version.
2. Idempotency journal server membuat entry secara atomik. Key sama/hash beda → 409 IDEMPOTENCY_MISMATCH. Key sama committed → hasil sebelumnya. Key pending → 202/pending status, bukan memanggil Google lagi.
3. Semua writes workspace, termasuk Settings/focus/provisioning/migration/export snapshot/delete, masuk executor serial yang durable. Sebelum write, baca target/header/index terbaru dan cek expected_version. Mismatch → 409 CONFLICT dengan latest safe fields; client dapat mempertahankan draft.
4. Batch mutation data + `ActivityLogs` operation marker di spreadsheet yang sama. Tulis nilai teks sebagai string literal; operasi multi-tab tetap satu batch bila saling bergantung. Validasi FK/unik/max tiga fokus di dalam serial executor.
5. Jika response pasti sukses, read-back seperlunya lalu commit metadata journal dan invalidasi cache akun. Jika crash setelah Google commit tetapi sebelum journal commit, marker membantu rekonsiliasi.
6. Jika timeout/putus respons, status `outcome_unknown`; freeze writes workspace dan cek marker + expected state. Jangan blind retry append. Absennya marker sesaat setelah timeout **bukan bukti request tidak akan commit kemudian**.
7. Serial successor hanya boleh berjalan setelah request terdahulu benar-benar terminal dan stale caller tidak dapat mengirim write lagi. Lease renewal/TTL dan fencing token di control store sendiri tidak melindungi Sheets karena Sheets tidak mengecek token itu. Jika executor tidak bisa memberi jaminan operasional yang diuji, G02 gagal; tetap read-only/prototype.

Ini kontrak rancangan dengan gate, bukan janji exactly-once/serializability global. Control-plane journal tidak satu transaksi dengan Google. Sheets dimodifikasi manual di luar aplikasi dapat melewati coordinator; MVP tidak mendukung simultaneous manual editing. Sediakan mode “Jeda untuk edit manual”, drain/freeze writes, refresh/validate setelah edit lalu resume. Header/fingerprint/version anomalies → repair_required; deteksi tidak menjamin menangkap race manual yang mengabaikan mode jeda. Protected range hanya guardrail.

### Saga operasi Drive/Calendar + Sheets

Tidak ada atomic transaction lintas Drive/Calendar/Sheets. Simpan journal langkah, stable external operation marker, dan lanjutkan/reconcile per langkah. Upload sukses tetapi metadata write gagal → jangan upload lagi; temukan Drive file operation marker dan coba link metadata yang sama. Unlink tidak menjalankan delete Drive. Event create sukses tetapi task-link gagal → event tetap ada di Calendar, tampilkan pending link dan retry link saja.

## Calendar MVP

Primary calendar milik user, connect optional. Scope `calendar.events.owned`; tidak butuh calendar list scope karena `primary` digunakan langsung. Read-only UI untuk event yang tidak bisa diedit/unsupported. Capability dicek server. Pilihan multi-calendar dan incremental read-only consent tersendiri later. [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth).

- `events.list` untuk jendela tampilan yang dibatasi (maksimal 42 hari), `singleEvents=true`, `orderBy=startTime`, timeMin/timeMax dengan offset; habiskan pageToken. Simpan event di cache memori sementara, bukan tabel DB. Explicit refresh + refresh on window focus dengan debounce; label last fetched. Jangan janji realtime. [events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).
- UI create/edit/delete hanya event biasa non-recurring tanpa guests; tidak otomatis mengubah undangan, Meet, recurring master atau instance. Recurring/all-day tetap terbaca. Untuk unsupported action tampilkan “Buka di Google Calendar”.
- Timed events memakai RFC3339 instant dan IANA timezone; all-day memakai date dan end eksklusif. Jangan mengubah all-day menjadi midnight UTC. DST dan week boundary diuji.
- Update/delete memakai ETag + If-Match; 412 memuat ulang dan meminta penyelesaian conflict, bukan overwrite. [Conditional modification](https://developers.google.com/workspace/calendar/api/guides/version-resources).
- Create memakai ID stabil dari UUID yang di-encode valid base32hex + marker operasi privat; verify returned event pada duplicate/retry. Google memperingatkan collision ID terdistribusi; tetap pakai UUID dan journal, jangan mengklaim exactly-once absolut. [events.insert](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).
- Incremental sync/webhooks belum MVP. Jika ditambahkan later: parameter query konsisten, nextSyncToken hanya sesudah semua page, invalid token 410 → buang cache koleksi dan full sync, jangan hapus event asli. [Incremental sync](https://developers.google.com/workspace/calendar/api/guides/sync).

## Drive dan Document Hub

Upload server memakai user OAuth dan folder app-created. Tidak mengubah permission menjadi anyone/domain. Simpan drive_file_id dan sumber `app_upload`; binary ID yang pre-generated dapat diuji untuk retry upload, tidak untuk native Sheets. Display file link ke Drive, bukan download proxy arbitrary URL.

File eksternal dapat ditautkan memakai HTTPS URL dengan judul pengguna; menempel URL **tidak memberikan izin API** pada drive.file. Bila API 404/403, entry link tetap bisa disimpan/open di browser sesuai izin Google pengguna, tanpa thumbnail/metadata palsu. Server selection hanya file yang sudah accessible ke aplikasi; bukan seluruh Drive.

Web Google Picker membutuhkan access token melalui `setOAuthToken`, sehingga ditunda selama no-browser-token berlaku. Jangan mengganti token vault aman dengan token endpoint untuk Picker. [Picker overview](https://developers.google.com/workspace/drive/picker/guides/overview).

## Cache, performa dan kapasitas

Frontend query key mengandung account/workspace/schema, dibuang saat switch/logout. Server private no-store untuk authenticated pages/API; CDN/public static cache hanya shell nonprivat. Dehydrated data SSR tidak boleh mengandung token, hanya data pengguna yang terotorisasi.

Batch read rentang bounded per modul, lazy fetch notes/documents, index/filter di server untuk volume MVP. Map UUID ke row dibangun ulang setelah external edit dan tidak dibagi antaruser. Per-mutation tidak baca seluruh note bodies atau isi file. Server cache personal bila perlu harus bounded, partitioned dan dihapus saat deletion; baseline MVP request-scoped.

Kuota referensi Sheets saat pemeriksaan: read/write masing-masing 300/menit/project dan 60/menit/user/project, rekomendasi payload sekitar 2 MB dan timeout proses API 180 detik. Verifikasi kuota aktual project saat implementasi. Retry bounded exponential backoff+jitter untuk 429/5xx, jangan tidur lama dalam request Vercel atau retry ambiguous mutation. [Sheets limits](https://developers.google.com/workspace/sheets/api/limits).

## Kontrak API konseptual

| Route family | Query / command |
|---|---|
| /api/auth/* | Login/callback/logout, server-only token exchange |
| /api/workspace | Status, setup/resume; client tidak memasok spreadsheetId |
| /api/areas, /projects, /tasks, /subtasks | Bounded list, create, update, soft-delete, restore |
| /api/daily-focus, /notes, /daily-logs, /quick-links, /reflections | Validated CRUD, constraints schema |
| /api/weekly-recap | Derived report, rentang week, bukan write |
| /api/calendar/events | Bounded read dan supported event commands |
| /api/documents, /uploads | Hub metadata, server upload dan link |
| /api/operations/:id | Status pending/committed/conflict/unknown, authorize subject |
| /api/account/export, /delete, /disconnect | Reauth/CSRF, journal dan lifecycle |

Error envelope: `code`, pesan aman berbahasa UI, `request_id`, `retryable`, `operation_id?`, `details` terbatas field validation/latest version. Jangan meneruskan raw Google body. HTTP 400 input, 401 session, 403 permission, 404 unavailable, 409 conflict, 413 upload, 422 schema/data invalid, 429 throttle, 503 dependency/coordinator unavailable. `202` berarti pending, bukan saved.

### Katalog kegagalan realistis

| Kode app / penyebab | Pesan UI contoh | Aksi dan retry |
|---|---|---|
| SESSION_EXPIRED | “Sesi berakhir. Masuk lagi untuk melanjutkan.” | Login; draft tab dapat disalin, tidak auto-write |
| RECONNECT_REQUIRED / invalid_grant | “Akses Google perlu dihubungkan kembali.” | Reconnect akun sama; jangan loop refresh |
| SETUP_PERMISSION_REQUIRED | “Izinkan file workspace agar data dapat disimpan.” | Jelaskan drive.file; core belum siap, bukan demo persistence |
| CALENDAR_NOT_CONNECTED | “Calendar belum terhubung.” | Connect optional; Tasks tetap berjalan bila akses DB masih sah |
| FILE_UNAVAILABLE / 403 atau 404 | “File tidak dapat diakses. Periksa izin atau lokasi di Drive.” | Bedakan detail internal yang aman; jangan memastikan file terhapus dari404 saja |
| WORKSPACE_TRASHED | “Database workspace berada di Trash.” | Buka Drive untuk restore; jangan auto-create |
| SETUP_AMBIGUOUS | “Hasil penyiapan sedang diperiksa. Jangan membuat workspace baru dulu.” | Reconcile marker; freeze create |
| WRITE_OUTCOME_UNKNOWN | “Hasil penyimpanan sedang diperiksa.” | Poll operation status bounded; jangan tombol retry intent baru |
| CONFLICT / version atau Calendar412 | “Ada perubahan dari perangkat lain. Tinjau sebelum menyimpan.” | Latest/draft resolution; no automatic overwrite |
| RATE_LIMITED / quota | “Google sedang membatasi permintaan. Coba lagi sebentar.” | Bounded jitter untuk safe retry; tampilkan pending status sebenarnya |
| DRIVE_STORAGE_FULL | “Penyimpanan Drive tidak cukup untuk file ini.” | Buka Google storage management; tidak retry upload tanpa perubahan kapasitas |
| SCHEMA_REPAIR_REQUIRED | “Struktur database berubah. Workspace dibuka untuk baca sementara.” | Export/review repair; jangan clear data |
| WORKSPACE_CAPACITY | “Batas workspace beta tercapai.” | Tawarkan archive/export, jangan truncate atau ganti DB diam-diam |
| GOOGLE_ADMIN_BLOCKED | “Kebijakan akun Google membatasi akses aplikasi.” | Jelaskan hubungi admin/akun uji yang diizinkan; tidak bypass |
| INTEGRATION_NOT_CONFIGURED / API disabled | “Integrasi belum siap. Hubungi pengelola aplikasi.” | Operator perbaiki konfigurasi; bukan minta user scope lebih luas |
| DEPENDENCY_UNAVAILABLE | “Penyimpanan belum tersedia. Data belum disimpan.” | Fail closed; definite failure rollback, unknown tetap checking |

Reason/error body Google dipetakan di server dengan allowlist, tidak sekadar seluruh403 → reconnect. Storage exhaustion, quota, API disabled dan policy block memerlukan penanganan berbeda. T47 menguji masing-masing cabang ini.

## Environment dan delivery

Pisahkan local/test/production OAuth client, namespace file, secrets dan kontrol store. Environment variables server: Google client ID/secret, exact callback base URL, session key/hash salt, encryption key reference, control/executor credentials. Client config hanya nilai public yang memang perlu; tidak prefiks NEXT_PUBLIC untuk secret/token. `.env.example` kelak hanya nama/placeholder.

GitHub source, Vercel target runtime Node yang compatible dengan library; versi/region/timeouts dipilih dan diverifikasi pada spike. Tidak menjadikan proses Vercel yang hidup lama sebagai satu-satunya queue/lock. PWA caching policy mengikuti SECURITY. Paket dokumentasi ini tidak membuat layanan, repo remote, OAuth client atau deployment.


## D22 implementasi lokal — Drive browse dan batch reset

GET /api/documents/browse mengautentikasi ulang sesi dan memakai private no-store; folderId hanya ID tervalidasi. Google files.get memverifikasi folder/nontrash/izin user, lalu files.list dengan parent query, field mask metadata minimal, pagination max1000file/20pages. Root adalah folder app-visible melalui drive.file, bukan listing full My Drive. Tidak ada token/browser Google API.

Project delete_many mendukung detachReferences lengkap/versioned pada command; read snapshot terbaru di durable lane memastikan set dan version masih cocok. Perubahan project_id anak, soft-delete proyek, ActivityLogs dan system marker masuk satu repository commit existing. Reset UI merangkai Tasks100 lalu Projects100; status sukses setiap batch pasti sebelum lanjut, partial failure berhenti dan unknown freeze existing tetap berlaku. Satu rangkaian bukan transaksi lintas semua batch. Schema/provider/retention tidak berubah.


## D34 FINAL — Projects/quick-add polish and independent Drive identities

Owner explicitly corrected D30: cross-Drive access must NOT switch/logout workspace. Login workspace remains issuer+subject→one Sheets DB. Extra Drive identities are separately authorized metadata connections scoped to workspace owner+original session, never new workspace sessions or extra workspace databases. Documents now uses Sumber akun Drive + Tambah akun Drive, local disconnect with version/idempotency and known-commit UI; no workspace-logout link. Settings distinguishes Drive source management from workspace login. Upload remains active workspace Drive, disabled in secondary browse; Google editors open externally according to Google permissions. No cross-account copy/move/ownership or file writes added.

OAuth add flow reuses registered callback with independent encrypted pending purpose/PKCE/state/nonce and owner-session HMAC, select_account consent, openid/email/profile+drive.metadata.readonly only, include_granted_scopes=false. Verified Google claims derive a domain-separated credential key from owner+issuer+subject; completeLogin remains untouched for workspace/calendar/primary Drive. Success and rejected additional-consent callback preserve workspace session/receipt cookie; no logout/issueSession/credential overwrite. A changed/expired/logged-out workspace session or intervening lifecycle blocks attachment. Selecting workspace identity redirects to primary Drive permission guidance. Actual Google approval still requires owner interaction; no unverified warning bypass.

Existing Neon control provider expanded only by drive_connections identity/credential pointers, version/op marker and active state; credential envelopes still AES-GCM server-only. No file metadata/productivity content persisted there. SQL owner identity row-lock coordinates cap5, reconnect CAS, lifecycle exclusion and idempotent disconnect across instances. Source requests always owner-bound by opaque UUID, metadata-only wrapper disallows upload/media/export/Sheets/Calendar even if provider returns broader scopes. Active workspace DB direct-edit protection preserved across secondary view. Source switch clears path/list/cursor and aborts stale responses, state remains account-bound memory. Revoked extra credentials remain removable/reconnectable and do not affect workspace. Disconnect/delete workspace clears all extra credential envelopes under existing lifecycle lock; provider grants on extra accounts managed separately in Google. Existing base provider revocation semantics unchanged.

Apply control extension with node --env-file=.env.local scripts/apply-drive-connections-schema.mjs (already applied locally). This adds technical infrastructure only; no Sheets schema version/table/column migration. Lifecycle bootstrap now ensures pointer table exists before functions. No new dependencies/providers, deploy/push/sharing, user data deletion or real Google file writes.

Projects now uses AreaCards visual hierarchy with icon/status, area/title/description, due date, actual task/done/document counts, progress bar with right-hand percentage, aligned actions; existing commands/selection/reference guards retained. Quick add remains4real choices but now illustrated icon tiles with explanatory copy, native dialog/keyboard/backdrop dismissal. Font and app geometry retained.

Sources: Google OAuth web server authorization and OIDC reference (https://developers.google.com/identity/protocols/oauth2/web-server ; https://developers.google.com/identity/openid-connect/reference).


## D49 — To-do aggregate command

Tasks/create_todo/update_todo extend the existing authenticated command endpoint (same account-bound repository/durable lane/idempotency journal). Data includes deadline:{date,time}, parentTaskId, timezoneVersion; Task expectedVersion protects the aggregate. Server derives/validates zone, updates Task.due_date plus typed Relations task_schedule/reference and optional task→task/todo_parent in one commit/operation-marker set. Client cannot mutate these metadata records directly. FK/self/transitive cycles/duplicates/date-time/DST and stale timezone/task versions fail before repository submission. Ordinary Task date edits synchronize the typed schedule atomically. Parent association is optional reference, not a new workspace DB or automatic Subtasks/completion cascade. Metadata stays in Sheets, not control storage.

All-day has null time, no deadline has null date/time. Timed instants retain stored IANA zone, title/parent-only edits preserve deadline instant after workspace-zone changes. Local Calendar uses time-aware deadline projection; optional notifications remain active-app only. New UI captures no Google credentials, extra scopes, external calls or background jobs. See DATABASE_SCHEMA D49 and phase05 for exact evidence and rollback-reader limitation.

### D72 — Google Tasks optional synchronization

Google Tasks repository/service is server-only through the existing Google adapter and credential vault. One selected list, opt-in per-task links; explicit sync uses normalized baselines in Sheets Relations. No polling/background worker, separate productivity DB or client token. Automatic direction only when one side changed; both changed yields conflict with explicit resolution and ETag checks. Tasks app insert IDs are provider-assigned: ambiguous calls freeze existing durable lane rather than resend. No separate guaranteed partial-link recovery is claimed. Native API supports date-only scheduled field; local timed deadlines stay workspace-owned. See D72 and phase04 report for test/live boundaries.
