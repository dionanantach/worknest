# Google Sheets Database Schema

Schema target `1`. Satu spreadsheet per principal Google. Spreadsheet adalah DB workspace utama; vault sesi/token dan journal koordinasi tidak di spreadsheet. Tidak ada tab Users, Team, Membership, Events authoritative, atau Tokens.

## Konvensi fisik

- Header row 1, unik dan case-sensitive. Data mulai row 2; tab memiliki sheetId yang dipetakan server. Freeze header dan format kolom literal/date-text untuk menghindari autoformat.
- ID entitas UUID v4 string; row number bukan ID. Tab `_System` satu row; Settings key unik. Sel kosong = null opsional, tidak string `"null"`. Jangan menghapus trailing null saat mapping row.
- Semua date-only string ISO `YYYY-MM-DD`; timestamp UTC RFC3339 `...Z`; timezone IANA. ID, URL, JSON, boolean dan angka mempunyai serializer eksplisit, tidak bergantung locale spreadsheet.
- Bool disimpan boolean native, integer sebagai number; enum sebagai string. JSON kecil sebagai teks JSON valid (mis. tags); panjang total satu field produk maks 10.000 karakter. Nilai teks ditulis `stringValue` dalam UpdateCells, atau `RAW` untuk values API; bukan USER_ENTERED.
- String yang dimulai `=`, `+`, `-`, `@`, whitespace/control prefix tidak pernah dievaluasi sebagai formula. JSON export mempertahankan teks asli; CSV export menetralkan formula ketika dibuka spreadsheet.
- Unknown header ditoleransi dan dipertahankan jika tidak konflik; missing/duplicate required header → repair_required/read-only. Jangan otomatis menggeser kolom dan menulis ke target yang salah.

## Kolom audit bersama

`A` di tabel berarti tambahkan kolom berikut, dalam urutan ini setelah kolom domain:

| Kolom | Tipe | Aturan |
|---|---|---|
| created_at | timestamp! | Server; tetap saat update |
| updated_at | timestamp! | Server ketika mutation commit |
| version | integer! | Mulai 1, +1 per perubahan; expected_version dicek executor |
| deleted_at | timestamp? | Soft-delete; null aktif |
| last_operation_id | UUID! | Operasi terakhir, membantu read-back/idempotency |

`!` wajib nonnull, `?` nullable. Semua kolom yang disebut harus ada meskipun nilainya null. A berlaku pada Areas, Projects, Tasks, Subtasks, Documents, Notes, DailyLogs, QuickLinks, DailyFocus, Reflections, Relations. ActivityLogs append-only khusus. Settings audit sendiri. Uniqueness di bawah ditegakkan backend dalam serial executor; **bukan constraint native Sheets**.

## Header dan data dictionary

### _System — singleton

Header: `workspace_id, schema_version, app_namespace, environment, created_at, updated_at, owner_binding, setup_state, migration_id, last_operation_id`.

workspace_id UUID!, schema_version integer!, app_namespace string! stabil `personal-workspace`, environment enum local/test/production!, created_at/updated_at timestamp!, owner_binding string! opaque server-generated stable binding (bukan token/email mentah), setup_state enum initializing/ready/migrating/repair_required!, migration_id UUID?, last_operation_id UUID!.

owner_binding hanya consistency check, bukan otorisasi; file yang disalin tidak boleh dipercaya hanya karena nilai ini cocok. Pointer/identity server dan akses Google tetap harus diverifikasi. Schema lebih baru daripada app → read-only dengan pesan upgrade.

### Settings — key-value typed

Header: `key, value_json, updated_at, version, last_operation_id`.

key string! unique, value_json string JSON!, updated_at timestamp!, version integer!, last_operation_id UUID!.

| Key | Default / validator |
|---|---|
| workspace_name | `"My Workspace"`; trimmed 1–80 karakter |
| locale | `"id-ID"` atau `"en-US"`; pilihan bahasa UI akun (D65), tanpa mengubah locale spreadsheet atau isi pengguna |
| timezone | User confirms detected IANA; fallback `"Asia/Makassar"` |
| week_start | `"monday"` atau `"sunday"`; default monday |
| appearance | `"system"`, `"light"`, `"dark"` |
| accent_preset | `"terracotta"`, `"forest"`, `"blue"` |
| calendar_enabled | boolean; actual granted scopes tetap dicek server |
| calendar_id | `"primary"` bila enabled; null bila disconnected |

Focus Mode bersifat per-tab memori, tidak perlu preference global. Tokens, private credential, session ID, refresh result dan idempotency lock tidak boleh disimpan sebagai Settings.

### Areas + A

Header domain: `id, name, description, color, icon, status`.

id UUID!, name string! 1–100, description string? ≤2.000, color enum/preset! dari allowlist palette, icon string! dari allowlist Lucide, status enum active/archived!.

### Projects + A

Header domain: `id, area_id, name, description, status, start_date, due_date`.

id UUID!, area_id UUID? → Areas, name string! 1–200, description string? ≤2.000, status enum planned/active/on_hold/completed/archived!, start_date/due_date date?. Bila dua tanggal ada, due_date ≥ start_date. Project tanpa area sah. Progress dihitung, tidak disimpan.

### Tasks + A

Header domain: `id, area_id, project_id, title, description, priority, status, start_date, due_date, completed_at, sort_order`.

id UUID!, area_id UUID? → Areas, project_id UUID? → Projects, title string! 1–200, description string? ≤2.000, priority low/normal/high! default normal, status todo/in_progress/done/cancelled! default todo, start_date/due_date date?, completed_at timestamp? wajib ketika done saja, sort_order integer! ≥0. Date validation sama Projects. Tanpa deadline sah; overdue = due_date < today lokal dan status non done/cancelled.

Jika project punya area, task project-linked memakai area sama (diisi server); bila project tanpa area, task area boleh opsional. Memindah project ke area lain dengan task berbeda tidak cascade diam-diam: command eksplisit preview anak, serial batched update atau tolak. Default MVP tolak dengan pilihan unlink task/ubah area satu per satu.

### Subtasks + A

Header domain: `id, task_id, title, is_completed, sort_order`.

id UUID!, task_id UUID! → Tasks, title string! 1–200, is_completed boolean!, sort_order integer! ≥0. Parent harus aktif/nondeleted saat create. Soft-delete task bersama subtasks dan focus links yang terkait dalam satu mutation batch; restore menjaga versi dan hanya mengembalikan record yang termasuk operation delete itu. Tidak menghapus file/event tertaut.

### Documents + A

Header domain: `id, area_id, project_id, drive_file_id, name, mime_type, url, source_type, tags_json, is_favorite, availability`.

id UUID!, area_id/project_id UUID? FK, drive_file_id string? Google file opaque (jangan paksa UUID), name string! 1–200, mime_type string? terverifikasi API untuk accessible file, url HTTPS string!, source_type enum app_upload/app_visible/external_link!, tags_json JSON array! default [], maksimum 10 tag ×32 karakter, is_favorite boolean!, availability enum available/link_only/inaccessible/missing/unknown!.

app_upload/app_visible membutuhkan drive_file_id; external_link tidak butuh. URL tidak merupakan bukti izin. MIME tidak diisi dari ekstensi tak terpercaya. Uniqueness aktif drive_file_id bila ada, agar upload/import retry tidak menggandakan entry; URL link duplicate diberi peringatan, tidak wajib ditolak. Menghapus row hanya soft-delete metadata. Availability adalah status terakhir yang dapat diperbarui, bukan alasan menghapus original.

### Notes + A

Header domain: `id, area_id, project_id, title, content, is_pinned`.

id UUID!, area_id/project_id FK?, title string! 1–200, content plain text! ≤10.000 (boleh kosong), is_pinned boolean!. Tidak raw HTML/editor executable.

### DailyLogs + A

Header domain: `id, date, area_id, project_id, title, activity, result, obstacles, learning`.

id UUID!, date date!, area_id/project_id FK?, title string! 1–200, activity string! 1–2.000, result/obstacles/learning string? ≤2.000. Banyak aktivitas per hari sah. Lampiran/entitas di Relations, bukan binary di sel.

### QuickLinks + A

Header domain: `id, area_id, title, url, icon, sort_order`.

id UUID!, area_id FK?, title string! 1–200, url HTTPS! ≤2.048; tolak javascript/data/file dan credentials-in-URL; icon Lucide allowlist!, sort_order integer! ≥0. Tidak fetch URL otomatis.

### DailyFocus + A

Header domain: `id, date, task_id, sort_order`.

id UUID!, date date!, task_id UUID! → Tasks, sort_order integer! 0–2. Unique `(date,task_id)` dan `(date,sort_order)` untuk nondeleted. Maks tiga slot per hari **termasuk yang sudah selesai**; task done tetap tampil, tidak auto-diganti. Tambah task yang saat dipilih cancelled/deleted ditolak. Jika existing task kemudian cancelled, tampilkan status dan CTA remove; tidak auto-mengganti pilihan. Reorder semua slot satu atomic batch. Delete task soft-deletes focus link; restore tidak boleh melanggar kapasitas/keunikan hari itu, sehingga default tidak mengembalikan fokus otomatis.

### Reflections + A

Header domain: `id, date, accomplishment, obstacles, next_action`.

id UUID!, date date! unique nondeleted, accomplishment/obstacles/next_action string? ≤2.000. Minimal satu field nonblank saat save. Upsert menggunakan stable id + expected_version, bukan append tiap klik.

### Relations + A

Header domain: `id, source_type, source_id, target_type, target_id, relation_kind`.

id UUID!, source_type enum task/project/area/note/daily_log!, source_id UUID!, target_type enum document/note/task/project/calendar_event!, target_id string!, relation_kind enum attachment/reference!. Unique active tuple kelima kolom domain selain id (source_type,source_id,target_type,target_id,relation_kind). Source/target harus berada di workspace yang sama; target calendar_event memakai string JSON canonical `{"calendar_id":"primary","event_id":"..."}` dan diverifikasi server.

Allowlist MVP: daily_log→document/note/task, task/project/area/note→document, task→calendar_event. Self-reference dan pasangan lain ditolak. Relasi tidak memindahkan file atau mensinkronkan event menjadi task. Deleted target internal disembunyikan tetapi tidak di-cascade ke Drive/Calendar.

### ActivityLogs — append-only operational marker

Header: `id, operation_id, entity_type, entity_id, action, timestamp, resulting_version, payload_hash`.

id UUID!, operation_id UUID!, entity_type allowlisted string!, entity_id string!, action enum create/update/soft_delete/restore/reorder/setup/migrate!, timestamp timestamp!, resulting_version integer?, payload_hash SHA-256 canonical command! (bukan raw note content). Unique `(operation_id,entity_type,entity_id,action)` untuk valid marker. Tidak ada token/payload penuh/IP/email. Soft-deletions punya operation_id untuk restore relation tracking. Log bukan security audit tahan manipulasi karena pemilik Sheets dapat mengubahnya.

Weekly Recap membaca Tasks/DailyLogs/Reflections/DailyFocus; tidak membutuhkan tab WeeklyRecaps. ActivityLogs tidak dijadikan sumber cerita pribadi/AI.

## Integritas dan contoh sintetis

FK opsional harus null atau menunjuk row nondeleted. Archive tetap valid bagi relasi yang sudah ada; tidak masuk picker create default. Backend menolak cross-workspace IDs sekalipun UUID valid. Entitas child tak boleh ada tanpa parent. Index ephemeral ID/header dibuat ulang ketika versi/schema berubah.

Contoh semantik fixture (ID di fixture aktual harus UUID penuh): Area “Belajar”; Project “Belajar menulis”; Task “Baca satu bab”; Note “Ide latihan”; Doc “Contoh Panduan.pdf”; Log “Latihan ringkasan”. Tidak ada NIP, responden, angka survei, dokumen internal atau identitas nyata BPS.

## Direct edits dan recovery

Pengguna tetap pemilik Sheets tetapi concurrent manual edits bukan jalur tulis yang didukung MVP. Pause writes sebelum membuka edit manual; sesudahnya baca/validate semua header, types, duplicate IDs, versions, FK dan enum. Tanggal/angka yang autoformatted dianggap invalid sampai dinormalisasi dengan preview. Duplicate ID jangan dipilih “baris pertama”. Invalid row masuk daftar repair, bukan diam-diam dibuang.

Suspected structural corruption → workspace read-only, export raw safe JSON tersedia bila masih dapat dibaca, tawarkan langkah repair yang menjelaskan perubahan. Tidak pernah clear spreadsheet untuk “memperbaiki”. Range protection/warning bukan lock dan tidak mencegah owner mengubah data.

## Migration dan backup

1. Acquire serial workspace execution; hentikan writes; buat backup copy app-owned spreadsheet dengan izin pengguna atau minta export lokal sebelum migration berisiko. Jangan membuat public share.
2. Validasi current version, header dan capacity. Catat migration_id dan journal langkah di kontrol server; `_System.setup_state=migrating`.
3. Prefer additive migration, update mapping dan isi default hanya sel baru; jangan menimpa kolom pengguna/unknown.
4. Batch change + marker, verifikasi row counts/IDs/relations; schema_version naik setelah seluruh langkah valid. Retry tidak menggandakan tab/record.
5. Jika gagal/ambiguous, freeze dan resume/reconcile. Rollback memakai backup terverifikasi dengan konfirmasi, bukan overwrite otomatis.

Soft delete workspace rows dipertahankan 30 hari untuk restore, purge hanya melalui job terkoordinasi saat pengguna membuka aplikasi/explicit maintenance; jangan mengandalkan background job yang belum ada. Purge metadata tidak menghapus original Drive. ActivityLogs dipangkas untuk histori >90 hari melalui maintenance terkoordinasi, sambil menyisakan marker yang masih diperlukan pending operations. Export sebelum purge tersedia.

## Server control schema konseptual (bukan tab Sheets)

| Record | Data minimum | Larangan / lifetime |
|---|---|---|
| PrincipalBinding | issuer/subject, opaque owner_binding, workspace_id, Drive IDs, environment | Tidak isi produktivitas; sampai disconnect/delete sesuai opsi |
| OAuthCredential | encrypted refresh/access token, expiry, granted scopes, key version, credential_version | Server-only; hapus saat disconnect/delete |
| Session | hash random ID, principal ref, created/last_seen/absolute expiry, revoked_at | Idle 24 jam, absolute 7 hari baseline |
| PendingOAuth | state hash, PKCE verifier terenkripsi, nonce, redirect allowlist, expires_at | Sekali pakai, 10 menit |
| ProvisioningOperation | stable setup key, state, file IDs, operation marker, ambiguity | Jangan hapus sebelum terminal |
| MutationJournal | operation_id, workspace, hash, target_id/version, stage, result ref, retry state | Tidak payload Notes/Tasks penuh; minimum 7 hari sesudah terminal |
| ExecutorState | workspace/principal lane, active operation, delivery state, terminal proof | Durable; tidak auto-release hanya TTL |

Result ref mengacu ID/versi dan status; server dapat membaca ulang hasil dari Sheets. Apabila durable queue membutuhkan full command berisi user content, itu memperluas data control plane: wajib ADR privacy/retention baru, tidak diasumsikan disetujui oleh paket ini. Baseline menyimpan command hanya dalam memori executor dan journal metadata; crash sebelum submit → perlu intent dikirim ulang dengan operation_id sama dan hash cocok, setelah memastikan tidak ada in-flight call lama.


### D26 optional Settings

`display_name`: trimmed plain string<=60, empty allowed. `notification_state`: JSON-string<=60000 containing exactly read (unique compact identity hashes<=500) and snoozed (ID→safe millisecond timestamp<=500). No new columns/table/schema version. Only these optional keys support create-if-absent upsert expectedVersion0; existing keys require normal versioned update. Public snapshot allowlists these preferences; token/credential fields never included.

D28: Settings.accent_preset now accepts worknest alongside terracotta/forest/blue. New workspace provisioning defaults worknest. Existing values retained; no schema-version/column/table migration. Areas.color enum unchanged.

D29 optional Settings.avatar_id: exact preset IDs01-curly through12-robot from src/config/avatar-presets.mjs, or initials. Default absent01-curly. Versioned upsert only expectedVersion0; normal updates require actual version. Local assets only, arbitrary image URLs rejected.

D32: Settings.accent_preset expands exact allowlist with violet/lavender/plum/midnight, retains worknest/terracotta/forest/blue. IDs defined in src/config/accent-presets.mjs. Versioned update existing key; no migration of existing values. Areas.color unchanged.


D34 infrastructure only: pw_control.drive_connections(id,owner_binding,source_hash,credential_binding,version,active,last_operation,created_at). No filename/folder listing or productivity payload. Encrypted credentials remain pw_control.credentials under owner-domain-separated hash. connect_drive_source and remove_drive_source use global owner identity row lock, active ready session/lifecycle guard, max5 and revision/version checks. Workspace Sheets schema unchanged.

## D37 optional settings dan konteks tautan

Tidak ada perubahan header/tab/schema_version. Settings opsional: `task_view` = board/list; `task_sort` = due/priority/title; `sidebar_collapsed` boolean; `task_repeat_rules` string JSON maksimum 30.000 karakter, maksimal 100 aturan dengan field tepat id/taskId/frequency/interval/nextDate/anchorDay/enabled. Interval 1–30, anchorDay 1–31, tanggal valid 2000–2099, UUID aturan/sumber unik. Ini pengecualian terikat validator terhadap batas field JSON umum. Referensi sumber diperiksa ke Tasks akun yang sama.

Relations menerima source_type `quick_link` dengan source_id QuickLinks dan target_type `project` saja. Reader/validator versi ini diperlukan untuk enum tambahan; tidak ada migrasi fisik. `generate_recurring` menggunakan expectedVersion row task_repeat_rules, memperbarui Tasks dan aturan dalam command terkoordinasi yang sama, maksimum 100 tugas baru. Hanya title/description/priority/project/area disalin, status todo dan due_date kejadian; tidak menyalin subtasks, event atau referensi.


## D49 — Optional per-task schedule and parent relation (same physical headers)

Relations additional semantics: source_type=task, target_type=task_schedule, relation_kind=reference, target_id canonical JSON {"date":"2026-12-05","time":"17:30","timeZone":"Asia/Makassar"}. date must equal source Tasks.due_date (including null), time null is all-day; no time without date; strict HH:mm and valid/unambiguous local instant. One active schedule per source, retained with historical Task and purged with source. This typed record identifies Today-captured tasks independently of due date.

Task parent: source_type=task, target_type=task, relation_kind=todo_parent, target_id Task UUID in same workspace. Nullable selection removes/soft-deletes parent link. Exactly one active parent, no self/transitive cycle, historical unavailable targets retained for recovery until existing retention cleans references. Linking is a reference, not Subtasks storage or automatic parent completion.

Tasks/create_todo and Tasks/update_todo accept normal editable Task fields plus required deadline:{date:string|null,time:string|null}, parentTaskId:UUID|null, timezoneVersion:number; normal expectedVersion remains required. Date is also written into Tasks.due_date; supplied contradictory due_date is rejected. Caller cannot write task_schedule/todo_parent Relations directly. Aggregate commit uses existing Sheets batch/ActivityLogs operation; invalid or stale input produces no partial Task/Relations mutation. Ordinary Task due_date updates keep typed schedule synchronized. Export/inspection use updated validateCoreState; unchanged formatVersion/header schemaVersion does not imply old readers understand the new enums. No database migration or live user sheet edit was executed to install this code.

D54: Notes.content remains string <=10.000 including lightweight formatting markers. UI supports a fixed non-executable subset for emphasis/headings/lists/quote/code. No header/schema migration or HTML storage; raw text is exported unchanged, existing version/idempotency validation applies.

D55 supersedes D54 presentation encoding for edited Notes: content may contain `worknest:note:v1\n` + allowlisted rich-document JSON, still a string <=10.000 serialized characters, no header migration. Legacy plaintext/D54 markup read without automatic rewriting; save intent stores the new encoding (empty note=''). Node/mark/attribute/depth validation in shared reader; malformed/future payload displayed literally. Export raw content remains lossless, consumers need the new reader for formatting.

### D68 — Drive quick-access pointers

Relations also accepts source_type=document → Documents, target_type=drive_item, relation_kind=reference. target_id is canonical JSON {source,fileId,mimeType}; source is workspace or an owner-bound Drive connection UUID, fileId is a bounded Drive ID, mimeType a bounded string. Only server integration commands create/update this metadata. Documents stays an external_link with verified Google URL; metadata is in Sheets, not control storage. Active source+file pairs unique across active shortcut Documents. Deleted Documents retain pointer for restore; retention purges the relation with its source Document. Older readers must be upgraded before reading these enum values. No physical schema migration.

### D72 — Google Tasks link

Relations source_type=task, target_type=google_task, relation_kind=reference; target_id canonical JSON {listId,taskId,etag,localHash,remoteHash}. IDs and ETag bounded; baseline SHA256 hashes of normalized title/notes/date/status, no full duplicate payload in control DB. Server-only create/update/delete of typed metadata. One active link per workspace Task, one remote ID per list, and one list across active links. Retention removes link when its source Task is purged. Deleted source Tasks retain historical pointer; restore does not create another remote Task. No physical columns/version migration; old enum readers incompatible. External task body lives in Google Tasks by explicit D72 authorization while Sheets remains primary.

### D75 — Cancellation date for end-of-day visibility

Relations target_type=task_cancelled, source_type=task, relation_kind=reference, target_id JSON {at:ISO timestamp}. One active stamp per task; mutations are server-only and included in original Tasks create/update batch. Unchanged on edits while cancelled; soft-deleted on reopen, new stamp on re-cancel. Purged with source task by existing retention mapping. Legacy rows fall back to updated_at; first later edit freezes the previously known timestamp. No invented historical precision, no added columns. completed_at retains done-only contract. current display filter includes terminal tasks only on the corresponding local calendar day; history remains stored.

### D77 — Import existing Google Task

No added fields or enum values. Server-internal Tasks/import_google_task reuses Tasks create validation while preserving validated original Google completed_at for done tasks. Generic client commands cannot set this timestamp. Task+existing google_task Relations pointer commit atomically; expectedVersion0 and UUID prevent overwrite, active remote/list pointer uniqueness prevents import duplicates. No full remote content retained in control storage.

### D82 — technical Web Push routing

Tidak ada perubahan tab/kolom Sheets. Kontrol Neon additive: push_subscriptions(endpoint_hash, binding/session FKs, encrypted subscription, version/active/activated_at); push_mutations(session+operation, request hash, status/version); push_deliveries(endpoint+event fingerprint, stage/time). Tidak ada task/document title, due date, payload produktivitas atau salinan Notes/Tasks. Logout/session retention cascades routing/receipts. mutate_push function atomic optimistic version+idempotency; delivery unique constraint mencegah concurrent duplicate send. Unknown delivery tidak diretry.
