# ADR 0001 — control plane dan serial executor

Tanggal: 30 November 2026. **Status: evaluasi / belum disetujui, G02 NO-GO.** O01/O02 tetap unresolved. Tidak ada resource dibuat, akun/provider dipilih FINAL, atau deployment dijalankan. Workspace produktivitas tetap hanya Google Sheets.

## Kandidat dan hasil evaluasi dokumentasi resmi

| Kandidat | Primitive / batas | Penilaian |
| --- | --- | --- |
| Cloudflare Durable Objects SQLite, external dari Next/Vercel | Storage strongly consistent/transactional, metadata unique key/CAS dapat dirancang. PITR mencakup 30 hari. [Storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/). | Kandidat utama untuk eksperimen berikut, bukan adapter terpilih. Enkripsi credential aplikasi AES-GCM dengan key version+secret server terpisah; residency, backup/deletion semantics dan biaya akun masih perlu disepakati/diverifikasi. |
| DO concurrency gate saja | `blockConcurrencyWhile` membatasi event interleaving tetapi callback punya timeout/reset30s. [State API](https://developers.cloudflare.com/durable-objects/api/state/). | Tidak cukup sebagai jaminan terminal downstream Sheets. Persist pending sebelum submit dan freeze setelah reset; tidak unlock hanya karena timer. |
| DO lifecycle | Pada shutdown, sebagian HTTP/RPC in-flight dapat berlanjut bila tidak mengakses storage; akses storage menghentikannya. [Lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/). | Inferensi: global object uniqueness tidak membuktikan request Google lama berhenti. Bukti stale-caller dan downstream terminal masih wajib lewat adapter nyata/fault test. Jangan mengasumsikan rollout mengakhiri semua efek luar. |
| PostgreSQL control metadata + worker terpisah | Row/advisory locks dan transaction dapat mengoordinasikan metadata. [Explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html). | Tidak memberi CAS atau fencing pada Google. Worker yang kehilangan koneksi lock bisa tetap menulis ke Sheets. Kandidat vault/journal, bukan solusi executor lengkap; managed provider, biaya, backup dan worker execution belum dipilih. Tidak ada PostgreSQL lokal/docker ditemukan. |
| TTL lease/local mutex/Sheets lock | Counterexample actual `02-counterexamples.json` | Ditolak sebagai bukti concurrency multi-instance. |

Dokumen [pricing DO](https://developers.cloudflare.com/durable-objects/platform/pricing/) diperiksa: SQLite tersedia Free/Paid, Free limit overflow menghasilkan error. Free compute100k requests/hari,13kGB-s/hari; paid included1juta requests/bulan dan400kGB-s, tambahan$0.15/juta request dan$12.50/jutaGB-s. SQLite storage punya metering terpisah. Ini tarif dokumentasi saat audit, bukan quote total/budget/approval. Cost total, plan pengguna, latency region dan retention acceptance belum diketahui. Tidak menyalakan billing ataupun membuat free resource sebagai efek samping.

## Kontrak adapter yang harus dibuktikan

Next server mengautentikasi ulang request, mengambil principal issuer+subject dan binding workspace di server. Browser hanya opaque session ID; server credential vault tidak di-cookie/props/session JSON. Route → auth/Origin/CSRF → validator → repository/executor. Client tidak menentukan spreadsheet ID. Seluruh auth HTML/API nanti private no-store.

Atomic journal key `(principal, workspace, operation_id)` + hash canonical/schema/type/target/expected_version. Tidak payload task/note di durable queue. Same hash replay terminal memberi result ref; mismatch409; pending202. Semua mutation workspace dan refresh/provisioning/lifecycle melalui lane yang tepat. Setelah terminal, journal retention7–30hari; unknown tidak dipurge otomatis. Credential terenkripsi, session hash, OAuth pending10menit; deletion/revocation policy sesuai SECURITY.

Executor harus menyimpan submitted state **sebelum** call dan tidak membiarkan successor atau retry berjalan setelah crash/timeout hingga caller lama tidak bisa submit lagi **dan** request downstream terminal. Marker hadir membantu rekonsiliasi; marker belum hadir bukan bukti tidak commit. Fencing di store saja tidak valid untuk Sheets. Bila terminal proof tidak bisa didapat, tetap frozen tanpa janji recovery timer. Kehilangan availability diterima, data integrity tidak dikorbankan.

Error envelope aman, metadata journal saja; schema planner mempertahankan unknown columns, ID-index rebuilt, tidak clear data rusak. Provisioning menggunakan discovery semua halaman dan marker; native Sheet create tidak memakai generated ID. [Drive create](https://developers.google.com/workspace/drive/api/guides/create-file) dan [Sheets batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate) diperiksa kembali. Atomic batch tetap bukan row CAS/coordinator.

## Compatibility target dan keputusan yang dibutuhkan

Next/Vercel routes stateless; external control service via authenticated server request merupakan opsi rancangan, **belum diuji**. Tidak filesystem/memory queue sebagai sumber kebenaran production, background promise serverless, atau long-lived Vercel process sebagai lock. Request timeout platform tidak menjadi izin retry unknown. Callback exact environment URL, HTTPS Secure/HttpOnly/SameSite cookie dan key secrets memerlukan konfigurasi host nyata. Actual Vercel instances/headers/cookies menunggu izin controlled preview terpisah.

Owner perlu menyediakan existing development OAuth client dan dua akun sintetis, serta memilih izin lingkungan eksperimen provider (misalnya DO SQLite) dengan region, retensi/backup dan batas biaya yang disetujui. Implementer kemudian menulis adapter nyata, menguji failure/reset/stale caller dan memutuskan GO/NO-GO berdasar evidence. Tidak meminta secret lewat chat dan tidak mengganti Sheets demi mempermudah koordinasi. Jika provider memerlukan full durable command payload, ajukan privacy ADR baru sebelum implementasi.
