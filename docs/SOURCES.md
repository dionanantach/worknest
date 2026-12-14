# Sumber dan verifikasi API

Diperiksa melalui dokumentasi resmi Google pada **30 November 2026**. Ini verifikasi dokumentasi, bukan eksekusi API dengan akun pengguna. Scope, metode, kuota project, library dan kebijakan consent wajib diperiksa lagi sebelum implementasi/rilis. Tidak ada source pihak ketiga yang dipakai untuk menetapkan perilaku OAuth/Drive/Calendar.

| ID | Sumber resmi | Klaim yang diverifikasi / batas |
|---|---|---|
| S01 | [Sheets scopes](https://developers.google.com/workspace/sheets/api/scopes) | drive.file tersedia; scope file-level, bukan tab-level |
| S02 | [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) | drive.file akses per-file, bukan enumerasi seluruh Drive |
| S03 | [OAuth web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server) | Code exchange server, offline access/refresh; library server berbeda dari browser |
| S04 | [OIDC](https://developers.google.com/identity/openid-connect/openid-connect) | Login identity, ID-token checks dan subject |
| S05 | [OAuth best practices](https://developers.google.com/identity/protocols/oauth2/resources/best-practices) | Credentials/token secure storage dan incremental consent |
| S06 | [Refresh-token expiration](https://developers.google.com/identity/protocols/oauth2#expiration) | External Testing tujuh hari kecuali identity-only, invalidation mungkin |
| S07 | [Drive create/manage](https://developers.google.com/workspace/drive/api/guides/create-file) | Generated ID tidak dapat membuat native Sheets; duplicate-create recovery perlu dirancang |
| S08 | [files.create reference](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/create) | Metadata create/upload endpoint dan resource request |
| S09 | [Create/populate folders](https://developers.google.com/workspace/drive/api/guides/folder) | Folder MIME dan parent organization |
| S10 | [Custom file properties](https://developers.google.com/workspace/drive/api/guides/properties) | appProperties privat aplikasi dan searchable; bukan lock |
| S11 | [Drive search](https://developers.google.com/workspace/drive/api/guides/search-files) | files.list, query dan pagination |
| S12 | [Sheets batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate) | Atomic updates dalam request, collaborator caveat; bukan distributed lock |
| S13 | [Sheets limits](https://developers.google.com/workspace/sheets/api/limits) | Per-minute limits, rekomendasi payload, timeout dan backoff |
| S14 | [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth) | events.owned, readonly alternatives dan calendarlist scopes |
| S15 | [Calendar events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) | Window/pagination/primary/event expansion |
| S16 | [Calendar events.insert](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert) | Event create, ID format/base32hex, collision caveat |
| S17 | [Calendar resource versions](https://developers.google.com/workspace/calendar/api/guides/version-resources) | ETag/If-Match dan 412, insertion dibedakan |
| S18 | [Calendar incremental sync](https://developers.google.com/workspace/calendar/api/guides/sync) | Full/incremental flow dan invalid sync token recovery |
| S19 | [Calendar errors](https://developers.google.com/workspace/calendar/api/guides/errors) | Error reason/status dan handling resmi |
| S20 | [Google Picker overview](https://developers.google.com/workspace/drive/picker/guides/overview) | Web Picker setOAuthToken; konflik dengan no-browser-token di paket ini |

## Fakta vs pilihan desain

Google mendokumentasikan metode/izin/limit di atas. Pemilihan opaque session, provider kontrol minimal, executor serial, freeze unknown outcome, batas 3MiB, scope Calendar primary-only, perf target, retention dan urutan fase adalah **rancangan paket**, bukan fitur/jaminan Google. Kelayakannya harus dibuktikan pada G02/G06.

Tidak ada penilaian bahwa Sheets sendiri menyediakan FK, row CAS, unique constraint, distributed locking atau transaksi lintas Drive/Calendar. Semua constraint domain berada di backend, dengan batas direct/manual edits yang dijelaskan.

## Sumber keputusan produk dan desain

- Percakapan “Bikin Dashboard Pribadi”, ID `6b0cbdd5-9f5c-83ec-ab24-0a29ff9de27d`: keputusan terbaru Sheets dan tujuh fitur, branding flexible dan stack.
- Permintaan pengguna di chat saat ini: dokumentasi saja, references preserved, no-browser-token, concurrency spike, export/deletion, no BPS sensitive data, no deploy.
- Referensi lokal yang diinventaris dan disalin: [references/README](../references/README.md). Guideline Markdown dan PDF diperiksa; dua screenshot diinspeksi langsung.
- Link atribusi visual yang tercantum pada guideline: [Worklyze](https://dribbble.com/shots/26611764-Worklyze-HR-Management-Dashboard), [Folkd](https://dribbble.com/shots/27521206-Folkd-HR-Management-Dashboard-Recruitment-Page). Analisis desain di paket berdasar salinan lokal, bukan klaim pemeriksaan halaman Dribbble saat ini.


## Verifikasi D22 — 2 Desember 2026

Drive parent query dan folder MIME diperiksa pada https://developers.google.com/workspace/drive/api/guides/search-files dan https://developers.google.com/workspace/drive/api/guides/folder ; scope drive.file pada https://developers.google.com/workspace/drive/api/guides/api-specific-auth . Batas izin per-file dipertahankan. Event insert/primary/sendUpdates diperiksa pada https://developers.google.com/workspace/calendar/api/v3/reference/events/insert . Local installed Next route-handler guide dibaca sebelum route baru; tidak upgrade dependensi.


## D25 sources checked — 2 Desember 2026

https://developers.google.com/workspace/drive/api/guides/api-specific-auth : drive.metadata.readonly untuk metadata dan restricted-scope boundary; dipilih daripada full drive atau drive.readonly content scope. https://developers.google.com/workspace/drive/api/reference/rest/v3/files : webViewLink dan capabilities.canEdit. Installed Next route-handler docs dibaca sebelum route auth baru. Tidak upgrade dependency/lockfile.
