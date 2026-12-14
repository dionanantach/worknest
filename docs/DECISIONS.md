# Keputusan dan hal terbuka

Tanggal baseline: 30 November 2026. Sumber percakapan: `6b0cbdd5-9f5c-83ec-ab24-0a29ff9de27d`, Bikin Dashboard Pribadi. Lima turn tersedia melalui pembacaan thread; keputusan terakhir tentang Sheets mengesampingkan usulan Supabase sebelumnya. Teks parsial/cache bukan bukti implementasi sudah ada.

## FINAL dari pengguna dan percakapan

| ID | Keputusan | Dampak |
|---|---|---|
| D01 | Google Sheets per akun adalah primary workspace DB | Semua entitas personal di spreadsheet pengguna |
| D02 | Drive file storage; Calendar sumber kebenaran agenda | Jangan membuat event authoritative di Sheets |
| D03 | Multi-user personal, satu workspace per akun MVP | Tidak ada membership, undangan, role tim atau workspace bersama |
| D04 | Next.js, TypeScript, React, Tailwind variables | Backend melalui server routes, bukan Apps Script utama |
| D05 | Noto Sans Light 300, Regular 400 bila perlu | Dense table/form/error memakai 400; referensi lokal didahulukan |
| D06 | Lucide, Motion reduced motion; Lenis selektif/native default | Tidak scroll hijacking di workspace |
| D07 | Google OAuth, GitHub, Vercel, PWA, Antigravity | Paket ini hanya dokumentasi; implementasi/rilis terpisah |
| D08 | Branding bisa diganti | Konfigurasi terpusat, ID data bebas branding |
| D09 | Tujuh fitur produktivitas dipertahankan | Seluruhnya masuk MVP lengkap, bukan dihilangkan saat staging |
| D10 | Tidak Supabase workspace DB, Rust atau fitur tim | Alternatif lama tidak berlaku |
| D11 | File asli Drive dipertahankan saat unlink | Penghapusan sumber tindakan terpisah; tidak tersedia di MVP |
| D12 | Tidak token Google terbuka di browser; tidak data BPS sensitif | OAuth server dan fixture sintetis wajib |

## Rancangan paket ini (baseline implementasi, bukan fakta yang sudah diuji)

| ID | Rancangan | Alasan/validasi |
|---|---|---|
| P01 | Opaque session cookie + encrypted server token vault | Menghindari token di browser; spike wajib |
| P02 | Kontrol server minimal terpisah dari DB workspace | Sesi, revokasi, refresh coordination dan write serialization lintas instance |
| P03 | Serial executor + journal; freeze ambiguous workspace | Menghindari klaim exactly-once yang tidak didukung Sheets |
| P04 | Calendar MVP primary milik akun, optional connect dan read/write events | Batas izin dan UI sederhana; multi-calendar gabungan later |
| P05 | Native web Picker ditunda; URL link + upload server di MVP | Web Picker memakai browser access token dan berbenturan D12 |
| P06 | Semua tujuh fitur selesai G05, kualitas/PWA G06–07 | G03 hanya checkpoint core, bukan definisi MVP akhir |
| P07 | Bahasa awal Indonesia, tanggal mengikuti timezone pilihan | String dipusatkan, UI bahasa lain later |
| P08 | Default timezone deteksi browser lalu konfirmasi; fallback Asia/Makassar | Tidak mengunci semua pengguna ke zona pemilik proyek |
| P09 | Export JSON + CSV, deletion keep-files default | Kepemilikan data dan mengurangi penghapusan tak sengaja |
| P10 | PWA tanpa penyimpanan privat/offline mutation | Menghindari data tertinggal di perangkat bersama |

## Unresolved / bukti yang harus dilengkapi

| ID | Pertanyaan | Pemilik/waktu | Fallback dan gate |
|---|---|---|---|
| O01 | Provider session vault/control store dan durable serial executor mana? | Implementer pada G02, keputusan owner untuk biaya | Belum dipilih. Tanpa primitive yang terbukti, live write BLOCKED; jangan ganti Sheets |
| O02 | Dapatkah stale executor dipastikan berhenti sebelum successor menulis? | Implementer spike S2 | Lease TTL/fencing token sendiri tidak cukup karena Sheets tidak memeriksanya. Jika tidak terbukti, G02 FAIL |
| O03 | Domain, OAuth client, brand final dan audience consent? | Owner sebelum live auth/G07 | Pakai placeholder lokal; jangan publish consent/production |
| O04 | Apakah native Picker akan dibutuhkan dengan aturan no-browser-token tetap? | Owner setelah MVP | URL-link memenuhi MVP, native Picker tetap tertunda; jangan memperluas scope/mengekspos token |
| O05 | Target beta size, region, biaya dan kapasitas aktual? | Owner + implementer G02/G06 | Target uji sementara 5 akun aktif/10 sesi, bukan janji skala publik |
| O06 | Peninjauan privasi, masa simpan dan syarat layanan final? | Owner G07 | Baseline teknis SECURITY tersedia, belum dokumen hukum yang disahkan |
| O07 | Hak penggunaan referensi screenshot publik? | Owner sebelum materi publik | Pakai sebagai inspirasi internal, tidak redistribusi sebagai brand/marketing |
| O08 | Latensi, kuota dan kebijakan Google Workspace admin di akun target? | Implementer G02/G04 | Uji akun sintetis personal; akun organisasi yang diblokir diberi error, tidak dibypass |

Jangan menandai item terbuka sebagai selesai tanpa tanggal, keputusan, bukti dan dampaknya. Jika batas API menghalangi requirement, ajukan ADR yang sempit; Sheets tetap FINAL sampai pengguna sendiri mengubahnya.

## Pembaruan instruksi eksekusi — 30 November 2026

**D14 FINAL (instruksi lanjutan pengguna):** implementer memilih dan mengerjakan keputusan teknis rutin/provider/config development/region/test tanpa meminta owner memilih. Pembuatan layanan development gratis dan konfigurasi Google diizinkan; login, consent akses atau tindakan akun owner diserahkan saat diperlukan. Tidak mengaktifkan billing/metode pembayaran, deploy/push/publikasi atau melewati gate. Menggantikan kebutuhan pemilihan rutin owner pada checkpoint/ADR sebelumnya; tanggung jawab implementasi tetap agent.

**D13 FINAL (prompt pengguna saat implementasi):** jalankan 00–07 berurutan otomatis setelah masing-masing gate PASS, tanpa konfirmasi rutin. Menggantikan aturan berhenti per fase dalam README, AGENTS, BACKLOG dan prompts; tidak menggantikan prasyarat gate, scope, keputusan data, atau larangan deploy/push/resource berbayar. G00 tetap dokumentasi saja. Jika gate BLOCKED, selesaikan pekerjaan independen di fase aktif, catat checkpoint, dan jangan mengklaim fase berikut sudah dijalankan. Owner: pengguna; implementer mencatat bukti per fase.

Progress O01/O02 (30 November 2026): evaluasi provider di `adr/0001-control-plane.md`; DO SQLite kandidat eksperimen, **bukan keputusan FINAL atau adapter teruji**. Counterexample dan100 races model dijalankan; stale provider executor/downstream terminal proof belum ada. O01/O02 tetap terbuka, G02 BLOCKED/NO-GO. O03/O08 juga belum memiliki OAuth/test accounts/live evidence. Lihat `spike-results.md` dan `CHECKPOINT.md`. Tidak ada perubahan keputusan Sheets, scope, atau izin publikasi.

## Aktualisasi kontrol development dan persetujuan owner

30 November2026: O01 dipilih implementer sesuai D14: **Neon Free primary Postgres, AWS Singapore**, project development terpisah. Atomic functions + persistent lane tanpa TTL; tidak mengklaim DB SQL dapat mem-fence Google. Pending/unknown mempertahankan freeze; tidak ada successor sampai known terminal. O02 tetap membutuhkan penyelesaian seluruh fault matrix sebelum GO. ADR0003 dan evidence actual Neon/Google menjadi sumber status; paragraf progress historis di atas bukan status terbaru.

Owner menyetujui secara eksplisit migrasi credential Google kedua akun dalam ciphertext AES-GCM, hash sesi, pointer workspace dan metadata journal ke Neon Free; kunci dekripsi tetap lokal, tidak productivity content/plaintext token. Migrasi dan20-request/two-process Google refresh race berhasil (`evidence/02-neon-migration.json`, `02-google-refresh-live.json`). O03 development OAuth dan dua test accounts tersedia; audience Testing tetap tidak dipublikasikan. Persetujuan tidak mencakup deploy, paid plan atau public sharing.

30November2026 — **O01/O02 development resolved, G02 local GO**: ADR0003 provider actual dan local executor contract lulus evidence S1–S3/T01–T17 minimum live+provider, S4 terukur (`spike-results.md`, `phase-reports/02.md`). Completed provisioning steps resume; unknown tetap freeze tanpa takeover/retry. Ini keputusan teknis rutin D14, bukan perubahan FINAL Sheets. Actual Vercel process termination/multi-instance tetap belum diverifikasi dan release blocker. O03 development tersedia; domain/brand/public consent tetap G07. O05 target5/10 masih model vs2actual Google accounts; tidak menjanjikan beta capacity.

## D15 FINAL — cakupan akun uji lokal, 1 Desember2026

Owner menjawab “pakai2 itu aja ya cukup kan” atas kebutuhan tiga akun tambahan T51. Gate lokal memakai **dua akun Google uji yang tersedia dan10sesi aktif**; skenario lima akun Google nyata tidak menjadi prasyarat lokal setelah pembaruan ini. Fixture standar100projects/1000tasks/200notes/200documents tetap,30sampel read dan write per akun, cold/warm terpisah, request budget dan seluruh security/concurrency/integrasi gate tetap berlaku. Ini perubahan cakupan akun pengujian, bukan bukti kapasitas lima akun dan bukan penggantian Google integration dengan model. Simulator lima principals sebelumnya tetap berlabel model. Uji kapasitas lebih luas sebelum memperluas beta tetap tanggung jawab implementer setelah akses/izin tersedia. Target Vercel/HTTPS/multi-instance tidak diuji tanpa deployment terpisah.

## D16 FINAL — persentase progres kartu, 2 Desember 2026

Owner meminta audit keseluruhan UI dan persentase progres yang normal di kanan bar. Persentase menjadi metadata 12px/400 pada baris yang sama dengan bar; jumlah tugas selesai di bawah. Berlaku pada workspace dan demo. Rumus progres, batas data, kontrak penyimpanan dan status gate fase07 tidak berubah. Penyederhanaan visual dan pemeriksaan lokal dicatat pada tambahan laporan fase01.


## D17 — pengingat, pemilihan entri dan header, 2 Desember 2026

Permintaan owner mengizinkan pengingat tugas, pemilihan penghapusan proyek/catatan dan akses tema di header. Implementasi awal pengingat di dalam aplikasi: overdue/hari ini/3hari ke depan, berdasarkan snapshot Sheets dan timezone workspace; tidak mengklaim push/background saat aplikasi ditutup. Filter aktif Projects kini mengecualikan completed dan archived; filter Semua mencakup keduanya. Multiselect memakai soft-delete existing per entri, expected version dan konfirmasi, berhenti pada kegagalan/pending; tidak menghapus otomatis fixture atau file Drive. Akun diberi pintasan header dan tetap dapat diakses dari navigasi. Tema header memakai Settings server yang sama, bukan localStorage.


## Calendar inspection — 2 Desember 2026, keputusan perlu owner

User meminta pemeriksaan browser mengapa agenda belum tampil dan menanyakan kalender lintas akun. Chrome native dibuka ke loopback, Calendar→Refresh menunjukkan fetchedAt aktual dan zero synthetic events, bukan error koneksi. Repository local/test secara eksplisit memfilter privateExtendedProperty pw_app/pw_env dan hanya calendars/primary; ini sesuai batas sintetis sebelumnya. Tidak menonaktifkan filter atau membaca agenda pribadi. Multi-calendar/read-only sharing atau tambahan OAuth account belum diimplementasikan. Perlu keputusan eksplisit perluasan batas data sintetis sebelum membaca event personal; data BPS/sensitif tetap dikecualikan. Kalender akun lain memerlukan shared access yang sah atau consent pemilik, bukan hanya memasukkan email. Google CalendarList/list scopes dan accessRole diverifikasi dari docs resmi. Tidak mengubah grant atau meminta scope lewat browser pada inspeksi.


## D18 FINAL — izin Calendar pribadi, 2 Desember 2026

Owner menjawab “gasken aja saya mengizinkan” atas pembacaan kalender pribadi terpilih, di luar filter event sintetis. Akun aplikasi dikonfirmasi melalui UI Account (email tidak disimpan dalam evidence). Izin memperluas pembacaan Calendar pribadi/kalender shared yang sah; data BPS/sensitif tetap dikecualikan, fixture/evidence tetap sintetis dan konten agenda tidak dicetak ke log/screenshot evidence. Satu workspace per principal tidak berubah. Multi-calendar awal memilih kalender dari CalendarList akun terhubung; akun lain harus membagikan kalender, bukan arbitrary-email access. Tidak menambah credential akun kedua atau sharing otomatis. Incremental consent menambahkan calendar.events.readonly dan calendar.calendarlist.readonly; token tetap server. Local personal reads memakai server-only config explicit CALENDAR_PERSONAL_READS=true. Mutations event pribadi/shared tidak dibuka; UI read-only dan mutation guard app markers dipertahankan.


## D19 — penyempurnaan agenda dan preview, 2 Desember 2026

Owner meminta lebih banyak/sedikit pada agenda, kartu agenda di panel Overview, hierarchy/warna/bold month, preview dari tanggal/event dan tautan bisa buka/copy. Implementasi UI memakai snapshot existing tanpa perubahan grant atau write Calendar. Scope D18 consent tambahan masih terpisah/pending; permintaan tampilan bukan bukti owner telah menyelesaikan consent.


## D20 — Overview scroll, task multiselect, kategori tautan, 2 Desember 2026

Owner meminta agenda Overview memakai scroll agar panel tetap ringkas, dokumen terbaru berupa kartu, Calendar Today, Tasks hapus banyak, dan Quick Links berkategori. Menggantikan disclosure daftar agenda Overview pada D19: seluruh agenda pada snapshot tersedia dalam native scroll region max340px, keyboard focusable. Disclosure deskripsi/list Calendar D19 tetap tersedia.

Tasks multiselect berlaku pada maksimal100hasil yang sedang ditampilkan, memakai soft-delete/version/idempotency existing per entri dengan konfirmasi dan stop failure/pending; tidak menghapus otomatis data demo. Quick Links kategori memakai FK area_id yang sudah tersedia (label Kategori/Area, kategori dikelola di Areas), dengan opsi tanpa kategori dan filter; tidak menambah tabel/kolom, DB atau migrasi. Today mengikuti timezone workspace. Keputusan ini tidak menyatakan handoff consent Calendar D18 telah selesai.


## D21 FINAL — board tugas, jadwal Calendar, dialog dan batch delete, 2 Desember 2026

Permintaan owner menetapkan Focus Mode header sebagai ikon berlabel aksesibel, popup dapat ditutup dengan klik backdrop, Calendar dengan jadwal berwarna dan panel agenda, serta Tasks berupa board status yang dapat digeser. Tasks default Papan: todo/in_progress/done/cancelled; Daftar tetap tersedia dan Trash selalu memakai daftar pemulihan. Drag dan select keyboard/mobile memakai command versioned yang sama, tanpa perpindahan sukses sebelum commit diketahui. Calendar default Minggu, tersedia Hari/Agenda/Bulan, timeline jam, all-day, overlap lanes, mini month dan agenda tanggal terpilih; sumber/izin/read-only D18 tetap berlaku. Referensi hanya inspirasi layout, tanpa menyalin branding/identitas.

Menggantikan mekanisme penghapusan sequential pada D17/D20: pilihan Tasks/Projects/Notes dikirim sebagai satu delete_many, maksimal100ID unik dengan expectedVersion per item, satu operation/idempotency dan satu commit atomik melalui koordinator existing. Konflik/validasi salah membatalkan seluruh batch sebelum commit; ambiguous write tetap pending/checking. Cascade, soft delete dan pemulihan existing dipertahankan; tidak menghapus sumber Drive. Dialog konfirmasi dikunci selama request penghapusan aktif agar status tidak hilang; kegagalan mempertahankan pilihan dan pesan. Tidak ada perubahan schema/provider/dependensi. Tidak otomatis menghapus fixture lama.


## D22 FINAL — Overview berwarna, akses Drive, Calendar Hari dan reset produktivitas, 2 Desember 2026

Owner meminta Overview mengikuti referensi dashboard, akses folder/upload Drive, variasi warna yang serasi, default Calendar Hari, hanya container Minggu menjadi strip tanggal+kartu agenda, menghapus teks Tanggal acuan dan memindahkan Hari ini di samping Agenda. D22 menggantikan default Minggu/timeline mingguan D21; Hari tetap timeline, Agenda/Bulan tetap tersedia. Referensi bukan branding/template data: tidak menyalin logo, orang, team, AI, approval, billing, storage quota atau statistik fiktif. Angka Overview dihitung dari snapshot aktif, motif ikon hanya dekorasi.

Owner juga secara eksplisit meminta menghapus seluruh Tasks dan Projects agar dapat diisi ulang. Reset memindahkan semua entri aktif (termasuk di luar filter/100hasil) ke Sampah dalam batch versioned maksimal100, Tasks lebih dahulu lalu Projects; batch selanjutnya hanya setelah commit sebelumnya pasti. Konflik/unknown menghentikan rangkaian dan menampilkan jumlah yang telah terkonfirmasi. Tidak mengklaim seluruh rangkaian atomik. Batch Projects kini dapat menyertakan detachReferences eksplisit lengkap beserta table/id/expectedVersion setiap anak aktif (Tasks/Notes/DailyLogs/Documents); isi dan area anak dipertahankan, hanya project_id dilepas. Validasi kelengkapan/version terjadi sebelum commit atomik per batch. Tanpa daftar detach tetap berlaku ARCHIVE_REQUIRED. Pemulihan proyek tidak otomatis mengembalikan tautan yang dilepas; Tasks lama yang menyimpan project_id memerlukan proyek dipulihkan dahulu. Tidak menghapus Notes, Documents, file Drive atau event Calendar sebagai bagian reset.

Drive browser server memakai scope drive.file yang sudah ada untuk menampilkan folder yang diotorisasi dan anak folder, pagination bounded, breadcrumb/search/open-source serta shortcut folder Files workspace. Upload existing tetap server-only,3MiB PDF/PNG/JPEG/TXT, disimpan ke Files workspace, bukan arbitrary selected folder. Login tidak berarti izin seluruh Drive; file/folder lain tetap bisa ditautkan HTTPS dan dibuka di Drive. Tidak menambah broad scope/native Picker/token browser, tidak public sharing. Calendar create ordinary event tetap langsung ke primary Google Calendar melalui service existing; personal/shared events tetap read-only D18. Handoff consent multi-calendar tambahan masih pending dan tidak dicoba bypass.


## D23 FINAL — Notes cards, Overview simetris dan to-do terperinci, 2 Desember 2026

Owner melaporkan catatan tidak dapat dihapus, panel bawah Overview tidak sejajar, meminta desain Notes seperti referensi kartu berwarna serta to-do/rincian pekerjaan di Overview. Layout kolom bebas D22 diganti grid2×2 dengan kolom sama lebar: Fokus/Agenda baris atas400px, To-do/Dokumen baris bawah440px desktop; mobile satu kolom dengan scroll internal bounded. Daftar Hari ini dan terlambat diganti to-do aktif/selesai yang juga mencakup tugas tanpa tenggat. Tambah umum dipindah ke page heading agar tidak menutupi dokumen.

To-do memakai Tasks dan Subtasks yang sudah ada, bukan tabel/DB checklist baru. Quick add membuat Task biasa (tanpa area/project/deadline wajib), expandable detail membuat/mencentang Subtasks, edit memakai editor Tasks existing. Completion rincian tidak otomatis menyelesaikan parent. Semua command memakai existing auth/CSRF/account binding/version/idempotency/coordinator; sukses dan clear draft hanya setelah commit pasti. Failure/pending mempertahankan isian dan checking behavior existing.

Notes menjadi grid kartu pastel stabil perID dengan pin/title/excerpt/tanggal/edit/delete, search title+content, filter aktif/disematkan/Sampah. Single delete sekarang dikonfirmasi dalam dialog dengan busy lock dan pesan error aktual; bulk memakai existing atomic delete_many max100hasil tampilan serta pesan error di dialog. Sampah hanya menawarkan restore, bukan pilihan hapus yang tidak bekerja pada entri terhapus. Tidak ada penghapusan permanen, penghapusan seluruh catatan pengguna, rich blocks, schema/provider/dependency change, atau perubahan Calendar/Drive scope.


## D24 FINAL — file manager, refresh menu, tanggal mini dan reset Notes, 2 Desember 2026

Owner meminta alignment Documents, tampilan file seperti referensi dengan opsi hapus, menu bertahan setelah refresh, tanggal mini Calendar clickable, to-do spontan tanpa rencana sebelumnya, dan secara eksplisit menghapus semua Notes untuk diisi ulang. Otorisasi reset Notes ini memperbarui batas D23: hanya semua Notes aktif pada snapshot intent, soft-delete versioned/idempotent ke Sampah; bukan hapus permanen/file Drive/entitas lain. Actual78Notes dipindahkan satu batch, readback0aktif dan tabel lain unchanged (notes-owner-reset.json). Stable plan privat berisi ID/version/operation saja.

Documents metadata memakai kartu/file list toggle,12entri per halaman, search/kind/favorite/active-trash filters, single delete confirmation, bulk selection halaman, dan restore. delete_many sekarang juga allowlisted Documents; tetap satu coordinated/versioned/atomic Sheets commit per batch dan tidak ada Drive deletion. Dokumen pengguna tidak otomatis dikosongkan. Folder Drive tetap drive.file app-visible, cards auto-fit dengan teks/CTA sejajar; tidak recursive-delete folder atau permission changes.

Menu module disimpan sebagai allowlisted query view di URL dan dibaca server pada refresh. Tidak menggunakan browser storage privat; URL hanya nama menu, tanpa konten/token/credential. Markers callback Calendar/reauth tetap memberi initial view yang benar lalu dibersihkan dari URL. Mini Calendar kini42native buttons44px dengan label tanggal penuh, selected/today dan onDate existing; Hari tetap default. To-do tetap Tasks/Subtasks existing dan dapat ditambah tanpa area/project/due date, kini dijelaskan singkat pada UI. Tidak schema/provider/dependency/OAuth-scope change.

## D25 FINAL — notification popover, sticky header dan seluruh daftar Drive

Owner meminta notifikasi mengikuti referensi, akses seluruh file Drive dan edit, serta header tetap saat scroll. Memperbarui batas listing D24: incremental optional drive.metadata.readonly mengizinkan seluruh metadata Drive akun terhubung; tidak membaca isi seluruh file, tidak memperluas Drive write/delete. drive.file tetap untuk upload/workspace. Edit isi Google Docs/Sheets/Slides dibuka pada editor resmi melalui webViewLink valid, hanya ditandai Edit jika capabilities.canEdit. Binary/noneditable files memakai Buka file. Token tetap server; broad listing hanya setelah grant actual. Tidak native Picker/browser token/embedded editor atau auto-sharing. Consent Google akun sama tetap diselesaikan owner, tidak bypass warning atau mengklaim grant berhasil sebelum terverifikasi.

Notification panel anchored/native popover memakai tasks overdue/today/+3days, agenda snapshot dan actual error/pending saja. Read/snooze marks per sesi tab, diberi label dan tidak diklaim persist/background push. Task resolve memakai command Tasks existing dan known commit. Tidak menambahkan Notifications DB atau schema baru. Header sticky mempertahankan akses cepat saat scrolling.

## D26 FINAL — persistensi notifikasi/personalisasi, first-paint theme dan mobile dock

Owner meminta alignment controls, Light sejak loading tanpa flash sistem, skeleton untuk read/login loading, selection pada card+sekali klik bulk-delete, custom nama sapaan, read-notification bertahan refresh, mobile navigation bawah. Menggantikan read/snooze memory-only D25: optional Settings keys display_name (plain text<=60) dan notification_state (bounded JSON read IDs+snooze timestamps<=500), tetap Sheets primary DB, tidak tabel/kolom/schema-version baru. Upsert optional keys hanya expectedVersion0 saat belum ada; updates versioned lewat coordinator/journal existing. Sukses visual hanya setelah commit, failure/pending mempertahankan state/draft.

Shell membaca preferensi Settings server per request sebelum document render, tanpa theme cookie/localStorage. Initial client shell memakai preference yang sama dan route/data read memakai skeleton; system appearance ditangani CSS media pada first paint. Satu tambahan bounded read Settings pada document request, bukan DB alternatif. Nama sapaan opsional di Settings, kosong→sapaan umum/timezone existing.

Documents bulk selection langsung pada card dan select-all hasil maksimal100; sekali klik Hapus N pilihan mengirim satu soft-delete batch tanpa dialog tambahan sesuai permintaan. Source Drive tetap, single-item deletion confirmation dipertahankan, tidak otomatis menghapus dokumen pengguna. Mobile<=767 dock bawah (Home/Tasks/Documents/Calendar/More/+), menu lengkap di drawer, safe-area/padding dan target44px; header mobile diringkas tanpa kehilangan Focus/Refresh yang tersedia di More. References hanya inspirasi, tidak copy avatar/branding.


## D27 — avatar header, clock icon dan skeleton containment

2 Desember2026. Owner meminta avatar akun, ikon kiri jam, dan memperbaiki skeleton yang keluar layout. Header memakai avatar ilustrasi SVG lokal; display_name yang sudah diisi menampilkan inisial maksimal2. Tidak remote image/tracking/upload atau scope baru. Tombol tetap berlabel Buka akun,44px; avatar dekoratif aria-hidden. Clock3 dekoratif di kiri time existing, interval/timezone unchanged. Legacy `.skeleton > div`48px sekarang mengecualikan skeleton-visual; wrapper visual auto-height sehingga metrics/rows masuk normal document flow dan footer di bawahnya. Tidak perubahan data/schema/dependency.


## D28 — Worknest brand layer, 2 Desember2026

Owner meminta penerapan worknest-brand-kit secara bertahap dengan font desain awal tetap. Kit README/tokens/brand-board diperiksa. Nama visual Worknest, logomark asli kit dan favicon lokal; tagline Your space. Your pace. Noto Sans300/400 existing tetap; tidak Plus Jakarta/Inter, tidak merombak layout/navigation/functional flows. Canvas light#F8F7FF, text#19154A, muted#625E80, subtle lavender borders; dark adaptasi kontras. Kartu kategori pastel/status existing dipertahankan. Worknest accent#4F46E5/#E9E5FF ditambahkan sebagai pilihan Settings; dark lighter equivalent. Existing stored terracotta/forest/blue tetap dipakai dan tidak dimigrasi. Workspace baru default worknest; namespace/discovery/session binding tetap personal-workspace. Tidak rename folder/spreadsheet existing.

Avatar default memakai aset lokal01-curly kit; custom display-name initials tetap berlaku. Aset original di kit tidak diubah. Login tetap single panel dan Google auth existing, tidak menyalin mockup email/password atau mengganti struktur. Ilustrasi login besar/avatar picker12 pilihan belum diterapkan agar scope perubahan bertahap. Public hanya aset yang dipakai+icons192/512. Tidak data productivity/source writes, dependency, scope atau deployment changes.


## D29 — avatar picker dan penjelasan mismatch akun

2 Desember2026. Owner melaporkan Drive akun lain rejected, tidak ada avatar picker, dan meminta ikon matahari kartu sambutan dihapus. Safe operational log confirms ACCOUNT_MISMATCH, bukan bukti Google test-user rejection. Binding issuer+subject dan expected-binding incremental consent tetap ditegakkan; tidak menghubungkan credential akun lain ke workspace aktif. Callback mismatch memakai allowlisted account-mismatch result dan UI menjelaskan pilih akun sama atau logout lalu masuk akun lain, workspace retained. Generic failure tidak lagi mengklaim pasti akun uji tidak diizinkan. Login prompt select_account memudahkan pemilihan akun setelah logout; bukan auto switch/token merge. Auth connection page Worknest accent. Tidak Google Cloud test-user allowlist changes/bypass consent.

Avatar picker12aset lokal kit+inisial tersedia Account dan Settings. Optional Settings.avatar_id allowlist exact13IDs, versioned upsert existing coordinator, SSR/public snapshot whitelist. Header memakai known committed avatar; failure/pending keeps prior. No arbitrary URLs/uploads/browser persistence. Sun decoration di overview welcome dihapus, theme header control tetap. No new columns/table/schema-version/dependency/provider; no source deletion/deployment.


## D30 — Settings per bagian, Drive explorer dan logo tanpa teks

2 Desember2026. Owner meminta Settings mengikuti referensi, logo tanpa teks tambahan, tampilan list untuk folder banyak, pemisahan Drive saya/dibagikan, ikon sesuai MIME dan folder bertingkat. Klarifikasi owner: pindah folder antar akun berarti mengganti akun yang ditampilkan, bukan copy/transfer ownership. Kontrak satu workspace per issuer+subject tetap. Documents/Settings Integrasi menyediakan Ganti akun Google→auth/development?switch=1; halaman menjelaskan logout lalu login akun pilihan, workspace juga berganti, existing data/credentials retained. Tidak direct token swap/credential merge atau multi-Drive mount. Tidak mengklaim login/grant akun baru selesai.

Settings jadi nav Profil/Tampilan/Workspace/Integrasi dengan baris label/control dan Save di header. Field dan avatar existing tetap, draft bertahan antar bagian, coordinated/versioned sends/failure retains. Tidak fake security toggles/password/billing/team dari referensi. Font Noto tetap. Sidebar/demo logo hanya logomark dengan alt Worknest, teks tagline dihapus.

Drive browser default list dengan grid toggle, compact rows, tipe/lokasi/modified metadata. Grid folder dibuat local CSS layered folder mengikuti arah referensi tanpa assets pihak ketiga. Lucide type badges: Docs biru, Sheets hijau, Slides kuning, Forms ungu, PDF merah; image/video/audio/archive/shortcut/generic berbeda. Ikon UI representasi jenis, tidak menyatakan set logo resmi Google. MIME determines label; permissions determine action. Browser tidak membaca isi file.

Mode my root menggunakan trashed=false and 'root' in parents; shared root memakai sharedWithMe; folder child selalu parent query, tidak menambah sharedWithMe filter agar inherited access terlihat. My Drive bukan sekadar ownedByMe; location labels menggunakan ownedByMe/driveId/shared minimal metadata. Shared with me berbeda dari organizational shared drives (belum ada dedicated shared-drive navigator); all accessible mode retained. Full modes memerlukan actual drive.metadata.readonly grant,1page100+cursor; supportsAllDrives pada folder metadata+lists. App mode existing bounds tetap. Tidak folder writes/move/delete/ownership, no scope/schema/provider/dependency change. Upload destination Files workspace tetap.

Primary sources consulted: https://developers.google.com/workspace/drive/api/guides/search-files ; https://developers.google.com/workspace/drive/api/guides/shared-drives-diffs . No live sensitive Drive listing used for fixtures/evidence.


## D31 — logo lengkap dan kartu Areas

2 Desember2026. Owner mengoreksi interpretasi D30: full logo berarti aset kit horizontal lengkap symbol+wordmark, bukan mark saja atau HTML nama terpisah. Sidebar live/demo dan login kini BrandLogo horizontal.svg, dark variant horizontal-dark.svg; original kit preserved. Favicon/avatar tetap ikon yang sesuai. Font aplikasi Noto unchanged; logo wordmark intrinsic asset. Tidak tagline HTML tambahan.

Areas mendapat dedicated cards (Projects tetap existing): muted color-matched surface,52px chosen icon, status pill, title/description, actual counts active projects/tasks and directly linked Documents, separate aligned edit/archive/delete footer. Task count includes direct area and unclassified task within matching area's project; excludes deleted/done/cancelled. No fake completion percentage for ongoing Areas. Color/icon fields now exposed in existing Area editor using existing allowlisted schema (terracotta/forest/blue;Layers3/BookOpen/Leaf/FolderKanban/Target). CRUD/version/idempotency/restore/server reference guards unchanged. Counts based on current snapshot, no extra provider requests. No new schema/provider/dependency/Google data writes/deploy.


## D32 — account-page alignment dan brand-family accent swatches

2 Desember2026. Owner melaporkan spacing/alignment halaman auth/development?switch=1 dan meminta aksen lebih banyak dekat branding dengan shape swatches. Connection page kini760maxwidth, same padding/grid gaps, integrated full logo/header, aligned session status/actions, consistent section dividers, simpler permission copy, native collapsible Calendar (default closed saat switch). Buka workspace secondary dan Logout primary saat switch; actual logout/CSRF/session/account selection unchanged. Tidak otomatis logout/login atau bypass same-binding consent.

Settings Tampilan dan demo menggunakan shared AccentPicker8choices: worknest, violet, lavender, plum, midnight, terracotta, forest, blue. Colored rounded-square shape+visible name+selected check+aria-pressed+keyboard-native button,44px+ target. New brand-family functional accents use contrast-adjusted light/dark values; raw lavender#A78BFA swatch decorative, functional lavender#7252B8/#D0B5FF ensures AA. Existing saved presets retained; selecting swatch edits draft and saving uses existing versioned coordinator, conflict retains draft/known committed UI. Server validator uses exact config preset allowlist, arbitrary CSS/URL rejected. No new columns/table/schema-version/provider/dependency or browser private persistence; body font unchanged. Areas classification color enum remains existing3, distinct from personal accent.

Gate PASS lokal: typecheck/lint/build/originals/boundaries;60/60spike includes expanded palette/old values/CSS rejection/version conflicts; existing demo6/6PASS18.3s. accent-alignment-verify40workspace viewport-theme cases+8connection cases axe0/nooverflow and actions geometry,16accent×theme measured text/onAccent>=4.5 and controls/focus>=3, swatch conflict/draft/save/reload PASS. Connection page check uses signed-in test session but no logout/Calendar action invoked; all productivity edits fixtures only,0Google writes. Desktop connection and mobile swatches screenshots inspected. Evidence accent-alignment-ui.json/accent-alignment-ui-run.txt/accent-alignment-spike.txt/accent-alignment-build.txt/accent-alignment-demo.txt. No deployment or live preference mutation.

## D33 FINAL — illustrated login, active account and task deadlines

Owner meminta ilustrasi folder login, identitas akun aktif untuk switch, task di Calendar, swatch curves lebih halus. Klarifikasi eksplisit owner: tenggat otomatis di kalender workspace; Google event hanya saat task dijadwalkan. Tidak auto-create Google event on task create. Tenggat task aktif/dated sebagai local derived entries dari Sheets snapshot, ditandai Tenggat, tersedia meski Google disabled/ungranted, day/week/month/agenda dan preview/edit-task; tanpa tanggal tidak diletakkan pada tanggal/jam rekaan. Done/cancelled/deleted hilang dari deadline projection; Google event independent tidak dihapus otomatis. Tombol Jadwalkan membuka existing event editor dengan title/description/task link, all-day default deadline; owner boleh pilih jam, lalu actual POST hanya setelah Simpan event di Google. Existing version/idempotency/journal/partial/ambiguous semantics unchanged. Linked-task preview tidak menawarkan create duplicate; edit task existing exposes relation. Weekly API window corrected from1to7days to match weekly UI and local task window; date math tested DST/year/week start. No schema/provider/scope changes.

Auth root + connection page memakai actual local kit desktop/mobile WebP in split layout/banner, HTML text not rasterized. Visible profile_email only from authorized server credential, no token or credential object sent. Account identity masked in evidence. Switch remains logout/login same-binding protection, no auto-connect cross-account. Swatches20px tile/15px inner curvature, progressive corner-shape squircle, softer shadow/selection without changing font/palette/AA.


## D34 FINAL — Projects/quick-add polish and independent Drive identities

Owner explicitly corrected D30: cross-Drive access must NOT switch/logout workspace. Login workspace remains issuer+subject→one Sheets DB. Extra Drive identities are separately authorized metadata connections scoped to workspace owner+original session, never new workspace sessions or extra workspace databases. Documents now uses Sumber akun Drive + Tambah akun Drive, local disconnect with version/idempotency and known-commit UI; no workspace-logout link. Settings distinguishes Drive source management from workspace login. Upload remains active workspace Drive, disabled in secondary browse; Google editors open externally according to Google permissions. No cross-account copy/move/ownership or file writes added.

OAuth add flow reuses registered callback with independent encrypted pending purpose/PKCE/state/nonce and owner-session HMAC, select_account consent, openid/email/profile+drive.metadata.readonly only, include_granted_scopes=false. Verified Google claims derive a domain-separated credential key from owner+issuer+subject; completeLogin remains untouched for workspace/calendar/primary Drive. Success and rejected additional-consent callback preserve workspace session/receipt cookie; no logout/issueSession/credential overwrite. A changed/expired/logged-out workspace session or intervening lifecycle blocks attachment. Selecting workspace identity redirects to primary Drive permission guidance. Actual Google approval still requires owner interaction; no unverified warning bypass.

Existing Neon control provider expanded only by drive_connections identity/credential pointers, version/op marker and active state; credential envelopes still AES-GCM server-only. No file metadata/productivity content persisted there. SQL owner identity row-lock coordinates cap5, reconnect CAS, lifecycle exclusion and idempotent disconnect across instances. Source requests always owner-bound by opaque UUID, metadata-only wrapper disallows upload/media/export/Sheets/Calendar even if provider returns broader scopes. Active workspace DB direct-edit protection preserved across secondary view. Source switch clears path/list/cursor and aborts stale responses, state remains account-bound memory. Revoked extra credentials remain removable/reconnectable and do not affect workspace. Disconnect/delete workspace clears all extra credential envelopes under existing lifecycle lock; provider grants on extra accounts managed separately in Google. Existing base provider revocation semantics unchanged.

Apply control extension with node --env-file=.env.local scripts/apply-drive-connections-schema.mjs (already applied locally). This adds technical infrastructure only; no Sheets schema version/table/column migration. Lifecycle bootstrap now ensures pointer table exists before functions. No new dependencies/providers, deploy/push/sharing, user data deletion or real Google file writes.

Projects now uses AreaCards visual hierarchy with icon/status, area/title/description, due date, actual task/done/document counts, progress bar with right-hand percentage, aligned actions; existing commands/selection/reference guards retained. Quick add remains4real choices but now illustrated icon tiles with explanatory copy, native dialog/keyboard/backdrop dismissal. Font and app geometry retained.

Sources: Google OAuth web server authorization and OIDC reference (https://developers.google.com/identity/protocols/oauth2/web-server ; https://developers.google.com/identity/openid-connect/reference).

## D35 FINAL — file actions, compact Drive sources, mini-calendar and Keep-style Notes

2–3 December 2026. Owner explicitly authorizes trashing the original selected Google Drive file. This supersedes the metadata-unlink-only restriction for this separate per-file action; Document Hub deletion still only soft-deletes its Sheets entry. No folder trash/recursive action, permanent deletion or ownership transfer. File menu provides native Google content editor, rename, and explicit original-file Trash confirmation. Current workspace DB is protected. Capabilities and source ownership are rechecked server-side; foreign connection UUIDs are denied. Files used by the app can use existing drive.file; arbitrary files require a separate explicit drive.metadata management consent (not full drive/content download). Secondary management consent is bound to the exact existing source identity and original workspace session; selecting a different account rejects the upgrade. Default add-account remains metadata-readonly. Workspace identity/DB and secondary upload restriction remain D34.

Drive v3 actual metadata response did not contain an HTTP ETag. Conditional rename/trash therefore uses the official v2 metadata compatibility endpoint, with v2 resource ETag + version, If-Match, bounded title/labels.trashed patches and capability checks. General browsing remains v3. Known success response required before UI removal; persistent workspace coordinator admits/submits/finishes each stable operation hash/UUID. Known 412 conflicts retain UI; ambiguous results freeze the lane and remain pending, never auto-retry or timeout takeover. No filename/content is stored in control; no schema/provider/dependency changes. Unknown-result automatic recovery is not newly claimed.

Drive source management now uses a header icon/native light-dismiss popover listing account labels, selected check, add and local disconnect. Areas/Projects metrics use consistent icon/label rows to prevent independent wrapping at fractional scaling. Day Calendar reads its existing bounded 42-day month window in one event-list call, filtering main agenda to selected day; mini dates show agenda dots and task-deadline squares. Local task markers come from the current Sheets snapshot even without Google enabled. Sidebar/timeline desktop bottoms align; agenda scrolls instead of shrinking cards.

Owner additionally requests a Google Keep-style Notes writing popup and Keep sync if possible. Notes editor is wider with borderless title/body, pin toggle, classification and explicit save, preserving existing versioned Sheets commands, conflict draft and attachment actions. Outside/Escape dismissal asks before discarding changed Notes; no autosave claim, fake toolbar, team sharing or extra note database. Google Keep official API is intended for enterprise administrator/domain-wide-delegation workflows, not the current personal Gmail OAuth flow. Keep sync is unavailable here; no unsupported/private API, browser scraping, Keep tokens or sync toggle added. Sheets remains the canonical Notes source.

Sources: https://developers.google.com/workspace/keep/api/guides ; https://developers.google.com/workspace/drive/api/reference/rest/v2/files ; https://developers.google.com/workspace/drive/api/reference/rest/v2/files/patch ; https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update .

## D36 FINAL — one avatar editor, Review dashboard, compact Notes and consistent spacing

3 December 2026. Owner requests avatar editing only in Settings, a useful Review dashboard, less crowded desktop Notes/editor and consistent spacing/alignment throughout the existing application. Account no longer mounts AvatarPicker; Settings/Profile remains the single avatar editor. Header avatar is retained as an account shortcut. No credential/login/lifecycle behavior change.

Review now composes the current account snapshot into a weekly dashboard: selected local date/week navigation, completed tasks, work logs, focus slot completion, open tasks due through selected week's end, seven-day completed/log chart, actual task-based open-project progress, daily reflection create/edit/delete, bounded activity list and current workspace inventory. Activity combines task completion dates, dated logs/reflections and the latest Notes/Documents/QuickLinks update per entry; it is explicitly not a historical audit trail. Deleted/cancelled/reopened task handling follows existing recap rules. Current inventory/project progress are labeled as current state, not reconstructed historical counts. Upcoming Google agenda is the already-loaded snapshot's near-term range, explicitly separate from selected week. Empty state values remain zero; no fabricated productivity score, trend, streak or progress. Navigation and reflection commands remain functional existing flows, no new API/provider/schema/Google permissions or requests.

Notes grid uses wider desktop columns, lighter icon actions, shorter complete-line previews and removal of redundant edit action (title opens editor). Editor expands to860px, defaults to title/body/pin and compact icon toolbar + Save; project/area and saved-note reference controls open only when their labeled icon is selected. Existing attachment create/unlink, version/conflict retained draft and explicit save are preserved; no autosave claim. Shared filter alignment, panel headings, account sections and reference form gaps follow existing16/24px spacing and44px controls; font and branding preserved. Menus audited across desktop/tablet/mobile and both themes; fractional CSS scale checked separately without claiming native Chrome toolbar90% proof.

## D37 FINAL — Alur kerja harian dan rutinitas, 3 Desember 2026

Permintaan audit pengguna menjadi prioritas: reset menyeluruh hanya di Akun/pengelolaan data, dengan cakupan dan konfirmasi ketik; aksi massal harian hanya muncul setelah pemilihan. Reset menjeda rutinitas terlebih dahulu agar tugas tidak kembali dibuat. Overview mendahulukan fokus, agenda dan tenggat; ringkasan inventaris di bawah. Sidebar desktop dapat diciutkan, drawer layar sempit, label Indonesia. Toolbar Tugas ringkas, default tenggat, preferensi tampilan/urutan disimpan per workspace. Inbox adalah tugas aktif tanpa proyek, area atau tenggat.

Jawaban eksplisit pengguna: tugas berulang berikutnya dibuat sesuai jadwal saat workspace dibuka meskipun tugas sebelumnya belum selesai. Implementasi daily/weekly/monthly berbasis tanggal dan zona waktu workspace; maksimal 100 tugas baru per pemeriksaan, kelanjutan lewat buka ulang atau Periksa jadwal sekarang. Tidak ada scheduler latar belakang atau event Google otomatis. Tenggat tampil pada kalender workspace; pembuatan event Google tetap lewat penjadwalan eksplisit. ID kejadian deterministik, CAS Settings dan koordinasi existing menjaga replay; entri yang sudah dihapus tidak dibangkitkan kembali.

Review menyediakan fokus/jadwal/refleksi; Daily Log menautkan tugas/proyek, halaman proyek mengumpulkan konteks, pencarian lintas snapshot akun aktif. Referensi Quick Links ke proyek menggunakan Relations, bukan kolom baru. Arsip ZIP hanya diperiksa secara read-only untuk kesiapan pemulihan; belum ada impor/overwrite. Sheets tetap DB utama, tanpa provider/dependensi/scope baru.

## D38 FINAL — Hari Ini, history menu, folder cards dan sumber Kalender, 3 Desember 2026

Prompt baru secara eksplisit memperbarui D37: KPI Tugas aktif/Proyek terbuka/Referensi tersimpan kembali ke satu baris langsung di bawah header Hari Ini dan tanggal lokal, label+angka saja dengan tujuan klik tetap. Desktop dua kolom2:1 natural-height: Fokus/To-do/Inbox di kiri, jadwal hari ini/tenggat di kanan; dokumen terbaru yang bisa dibuka di bawah. Narrow order header/KPI/Fokus/To-do/Jadwal/Inbox, lalu tenggat/dokumen. Fokus kosong memakai Pilih fokus utama dan previous unresolved task langsung terbuka dengan Lanjutkan hari ini.

To-do aktif hari ini menggunakan start_date, due_date atau Relations ke event dalam agenda hari lokal, mengecualikan tugas di Fokus dan selesai/batal/Sampah. Multi-day event memakai batas akhir eksklusif Google dan zona waktu workspace. Checklist memakai update status existing dengan expectedVersion dan tanpa sukses optimistis. Inbox Overview hanya quick-add dan count/link; daftar serta Aktif/Selesai tersedia lewat Inbox Tugas.

Perpindahan menu pushState satu entry saat view berubah; initial canonicalization replaceState dan popstate membaca view kembali. Tidak ada perubahan auth/session atau redirect login untuk navigasi menu. Back melampaui entry workspace pertama tetap mengikuti riwayat browser normal. Folder Drive default grid sculpted cards sesuai screenshot; list toggle tetap tersedia. Pilihan sumber Kalender dipindah ke icon native popover, grant dan kemampuan edit unchanged. Tidak ada schema/provider/scope baru.

## D39 FINAL — Restore expressive Today KPI styling, 3 December 2026

User rejects plain label/number KPI appearance and explicitly supersedes D38 label+number-only constraint: restore colored cards and lively icons. Existing KPI placement/order/counts/click destinations, Today content hierarchy and functionality remain. Violet/green/blue soft gradients, rounded icon tiles and restrained hover/keyboard-focus motion; prefers-reduced-motion disables transforms/transitions. No new data/API/dependency/schema.


## D40 — Presisi layout Hari Ini — 3 Desember 2026

Permintaan pengguna: perbaiki UI Hari Ini, tampilkan agenda dan rapikan alignment/spacing container. Menggantikan kolom independen 2:1 D38 dengan shared row tracks 3:2: Fokus/Agenda dan To-do/Tenggat sejajar atas-bawah; Inbox full-width. KPI berwarna D39 dipertahankan. Gap/padding desktop24px, tablet20px padding/16px gap, mobile16px padding. Agenda diberi heading eksplisit, kartu waktu/judul/preview dan native bounded scroll berlabel. Sumber agenda, timezone, preview dan command existing tidak berubah. Focus controls44px. Tidak ada dependency/provider/schema/scope baru atau deploy.


## D41 FINAL — Agenda lintas tanggal dan to-do bebas, 3 Desember 2026

Instruksi pengguna memperbarui filter D38: panel Hari Ini menampilkan seluruh event pada snapshot agenda yang sudah dimuat, bukan hanya event hari ini. Rentang repository overview existing tetap7hari ke depan, dilabeli eksplisit; tidak mengklaim seluruh riwayat Calendar. Native scroll max320px, tanggal+jam/seharian dan preview existing. Tidak ada fetch/scopes baru. Relasi event ke checklist harian tetap memakai event hari lokal agar tugas proyek untuk hari lain tidak ikut masuk.

To-do list menyediakan tambah langsung cukup judul tanpa required date/project/area/focus. Disimpan sebagai Tasks existing tanpa binding, expectedVersion0/UUID/idempotent command melalui send existing. Tugas bebas aktif tampil bersama tugas terjadwal hari ini, mengecualikan fokus, selesai/batal/Sampah; start_date masa depan tidak menjadi tugas bebas. Ini bukan database to-do terpisah; tugas bebas juga termasuk Inbox sesuai definisi existing. Draft hanya dikosongkan sesudah commit diketahui, rejected/throw tetap tersimpan di input; submit lock mencegah klik ganda. Daftar bounded scroll keyboard-accessible. Layout D40/KPI D39 dipertahankan. Tidak ada dependency/schema/provider/deployment/perubahan izin.


## D42 FINAL — Kartu agenda pastel dan to-do ringkas, 3 Desember 2026

Instruksi pengguna: agenda lebih hidup/warna-warni berupa card di dalam container, to-do lebih simpel. Setiap event memakai satu dari lima pasangan token pastel existing peach/sky/lilac/mint/rose berdasarkan hash ID stabil, dekorasi bukan kategori event. Kartu dengan aksen kiri, tanggal/jam, judul dan panah preview; native scroll/keyboard/date range tetap D41. Light/dark mengikuti token existing. To-do cukup input+plus/checklist judul, metadata status dan helper repetitif dihapus; Enter native submit, fokus kembali sesudah known commit untuk input berikutnya. Validation/pending/error-retained-draft dan Tasks/Sheets storage D41 tetap. Tidak ada API/scopes/provider/dependency/schema baru atau deploy.


## D43 FINAL — Baris to-do kosong dan KPI keempat, 3 Desember 2026

User meminta Enter menambah baris walau belum diketik dan satu KPI relevan. Checklist menggunakan draft rows lokal: Enter pada blank append/focus baris baru tanpa command/write Tasks kosong; Enter pada judul valid memakai existing authenticated/versioned create, lalu setelah commit baris tersimpan muncul dan draft baru fokus. Plus/touch setara Enter. Draft bisa dibuang; teks gagal disimpan tetap ada; blank rows jelas belum disimpan dan tidak dipersist sebagai fake task. Draft component key terikat accountKey, tidak bocor antar akun. No autosave/offline/background writes. Persisted checklist tetap task existing.

KPI keempat Selesai hari ini menghitung Tasks nondeleted statusdone dengan completed_at pada tanggal lokal workspace, tidak count reopened/cancelled/hari lain/invalid date. Klik menuju menu Tugas. Peach token existing, empat kartu desktop/2x2mobile<768 dengan tinggi setara. Tidak ada schema/provider/dependency/scope baru. Agenda D42 tetap. Applied React quality guidance for stable row keys, event handlers, pending guards, keyboard/native form, account-bound state and semantic controls.


## D44 FINAL — Edit judul to-do, kategori opsional dan sapaan hangat, 3 Desember 2026

User melaporkan klik teks langsung mencentang/menghilangkan tugas. Root cause: teks sebelumnya dibungkus label checkbox. Persisted row sekarang form dengan checkbox independen dan input judul; klik/ketik teks tidak toggle. Enter atau tombol Simpan saat dirty mengirim versioned update title+area_id via existing send. Checkbox disabled selama dirty/pending agar edit tidak terbuang oleh completion; failed/conflict mempertahankan draft. Komponen saved row key=id:version untuk menerapkan known committed snapshot; account-bound checklist tetap.

Kategori opsional memakai Areas existing: disclosure Kategori pada row baru/tersimpan dan opsi Tanpa kategori (null). Tidak wajib tanggal/proyek; tidak menambah model baru. Filter to-do memperbolehkan area_id pada tugas tanpa proyek/tanggal, sehingga pemberian kategori tidak membuat tugas hilang. Fokus/selesai/batal/Sampah dan future-date exclusions dipertahankan. Tampilan kategori existing dan current/deleted fallback, FK/auth/version tetap server.

Judul konten overview menggantikan Hari Ini dengan Halo, [display_name]! atau Halo, senang kamu di sini!, disertai Pelan-pelan, satu langkah kecil hari ini tetap berarti. Tanggal dan label navigasi Hari ini dipertahankan; React escapes display_name dan heading wraps. No new dependencies/schema/provider/scopes/deploy. Applied existing Next client guidance and React quality checklist.


## D45 FINAL — Kartu To-do dan search melebar di header, 3 Desember 2026

User reference calls for per-task cards with circle completion, editable title and compact category/priority metadata. To-do existing persisted rows now bounded rounded cards:44px checkbox hit target with circular28px visual, title input44px, optional native category pill, actual priority label and due-date/late indicator from existing fields. Draft rows keep Enter/empty-row behavior, plus and failed-draft guards D43/D44. Category uses native select styled as a compact pill with actual Area tone, optional Tanpa kategori/null; removes expanding details/form layout. No invented timer/count/action from reference. Selected-category geometry is unchanged.

Global search replaces centered Dialog with a44px header anchor and input bar whose right edge stays fixed while width expands left over220ms. Width measured/clamped to viewport; results in anchored below-header dropdown, no backdrop/focus trap. Ctrl/CmdK, initial focus, Escape/close focus return, outside pointer/focus dismissal, keyboard Tab/ArrowDown to results, actual current-snapshot result destinations preserved. Resize/scroll remeasure, reduced-motion disables transition. Search remains in-memory/current-account keyed; no new API/provider/scopes/schema/dependency. Reference image used as layout inspiration, no external logos/timer data/assets copied. No deploy/push/public sharing.


## D46 FINAL — Hapus To-do, daftar ringkas dan search kosong bersih, 3 Desember 2026

User explicitly requests per-item delete and minimal compact To-do, rejects duplicate empty-search helper box. Saved row now exposes44px Trash icon button with accessible label; sends existing Tasks/delete UUID/expectedVersion via send, no optimistic removal. Existing server soft-delete/Sampah semantics, no permanent delete/new API/schema. Failure retains task/draft, busy disables actions; same guard prevents duplicate submissions. Draft remove remains local; persisted delete stays separate from completion/edit.

Compact row6pxpadding/6pxgap/radius12, title/category inline where space permits, metadata wraps on narrow viewports. Default/low priority label hidden; high priority/due date actual fields remain, category optional. Search dropdown renders only for nonblank query; no duplicate helper text on empty search, reset query on close/open, preserve left expansion/results/keyboard/reduced-motion behavior. Focus ring moved to outer search box to avoid nested doubled outlines. No new provider/dependencies/scopes/deploy/public sharing.


## D47 FINAL — My Day berupa daftar dua baris, 3 Desember 2026

User overrides D45/D46 card layout with supplied My Day reference. Panel now Hari saya + actual month/year. Each existing task is an unboxed plain list row: small14px square checkbox visual inside44px target, editable title, secondary optional Area category and actual due/start date (Hari ini for current workspace day). No individual card border/radius/background, colored category pills or priority badges. Undated tasks show category only, no fabricated date/count. Dates use existing workspace day and humanDate; overdue tone preserved. Category remains native/optional (no area inferred/invented), text editing never toggles checkbox, save/conflict/soft-delete and blankEnter semantics retained. Draft entry plain/bordered-top only. No schema/provider/dependency/scopes/API or Search changes, no deploy/push/public sharing. Reference used for arrangement only, no names/assets copied into production fixtures.


## D48 FINAL — Fokus netral menyeluruh dan checklist satu baris sesuai referensi, 3 Desember 2026

User explicitly rejects thick purple focus shapes and replaces previous two-line concept with latest Todoist-style reference. Global --focus changed from violet/blue to neutral slate#4b5563 light/#cbd5e1 dark/system; keyboard outline1px with2pxoffset, summary/editor rules updated. Search input inside labeled wrapper has no nested ring; outer search/field uses thin neutral border. Keyboard visibility preserved, no removal of focus functionality; product KPI/brand/pastel agenda colors unchanged because screenshot issue is focus outline. Global source focus-rule search and computed-style audit used.

To-do panel now Hari ini + actual listed count/functional add icon; compact52px rows with circle22px visual/44pxclick target, editable title and actual due/start date on right, hairline divider, no inline category/default metadata or month subtitle. Category/null, save and soft-delete stay under per-row native light-dismiss/Escape options popover positioned/clamped to viewport, not in normal row layout. Draft options carry optional category/remove; Enter blank rows/known-commit save/failed draft preserved. Existing Lihat semua tugas moved below list. No fake dates/counts/timer/reschedule actions; identity/auth/write/version contracts unchanged, no dependencies/schema/provider/Google scopes/deploy.


## D49 FINAL — Tautkan Task, deadline seharian/jam, teks To-do tanpa kotak, 3 Desember 2026

User clarifies Task picker must select an existing Task, replacing Area category UI. New/saved To-do options select Task UUID (optional/null, same current workspace), date (optional), Seharian or Sampai jam (HH:mm), with explicit workspace IANA zone. Existing area_id on historical tasks is preserved; no implicit parent task title/status/date mutation or completion cascade. To-do title inputs have no border/background/outline/box-shadow, with a thin row underline for keyboard focus. Other form controls keep neutral accessible borders; date/time targets44px. Options lazy-render only when opened; native popover size/position observes content/viewport. First100 rows rendered with accurate count/all-task footer; existing Task selector only renders in the open menu, avoiding per-row5000-option duplication.

Persistence remains primary workspace Sheets: no physical header/schema/provider migration. Extend Relations enums with task_schedule target JSON {date,time,timeZone} (time:null = all-day; date:null = no deadline) under task/reference, one active schedule per source Task; this also marks a Task captured from Today so future-dated To-dos remain visible. Parent Task uses existing target_type task plus new relation_kind todo_parent, one active parent/source. Explicit Tasks create_todo/update_todo commands coordinate Task due_date/title + schedule + parent association in the existing serialized repository commit/idempotency journal/ActivityLogs. Task expectedVersion is aggregate CAS; timezoneVersion CAS prevents silently adopting a zone changed since the form loaded. Direct metadata writes/deletes denied; FK/self/cycle/duplicate/deadline/DST validators and full-state cycle inspection fail closed. Soft-deleted parents remain historical references; purging a parent removes its link via existing retention while preserving the child; ordinary date edits synchronize time metadata (clear date clears time), restore/export validation supports typed relations. Older server builds do not understand these added enum semantics; use the updated reader before reading new records, do not roll back readers silently.

Times stored with selected date and IANA zone, reject invalid/nonexistent/ambiguous local times. Editing title/parent with unchanged deadline preserves original instant even after workspace timezone changes; explicit deadline edits use current validated workspace zone. Local Calendar task projection now timed when appropriate (one-minute visual deadline marker, not a meeting duration/Google event); all-day retains exclusive end. Existing active-app notifications show stored hour/zone and compare timed overdue against current clock. No new Google API requests/permissions, background scheduler, offline edits, cloud resources, billing or deployment. Google tokens remain server-only. Future-date capture/list behavior explicitly supersedes the date-only Today filter for records marked task_schedule.


## D50 FINAL — Footer mengikuti dasar container — 3 Desember 2026

Pengguna meminta footer diturunkan dan disejajarkan dengan container. Shell live memakai flex column dengan tinggi minimum viewport; main mengisi ruang tersisa dan footer margin-top:auto. Padding kosong88px setelah footer desktop dihapus, gutter/max-width existing tetap. Konten panjang tetap native scroll tanpa fixed overlay. Mobile menyusun teks vertikal dan mempertahankan100px + safe-area untuk dock. Copy, data, API, branding dan demo tidak diubah.


## D51 FINAL — Skeleton mengikuti layout Hari Ini — 3 Desember 2026

Pengguna meminta skeleton sesuai card/container aktual. Loading workspace overview memakai varian overview tanpa panel luar/heading placeholder berulang; empat KPI memakai grid, ukuran dan tone yang sama, dilanjutkan shared today-columns Fokus/Agenda, To-do/Tenggat dan Inbox full-width. Focus Mode menampilkan kolom kerja saja; mobile mengikuti breakpoint/order existing. Calendar memakai kind calendar dan menu lainnya kind cards tanpa KPI generik. Status loading aksesibel dan reduced-motion tetap. Tidak mengubah data, request, auth, dependency atau footer D50. Skeleton memperkirakan panjang isi, bukan menjanjikan tinggi persis untuk jumlah data yang belum diketahui.


## D52 FINAL — Skeleton seluruh menu — 3 Desember 2026

Pengguna memperluas D51 ke seluruh menu. LiveWorkspace memilih skeleton berdasarkan WorkspaceView secara exhaustif untuk12menu: Hari Ini, Tugas, Proyek, Area, Kalender, Dokumen, Catatan, Log harian, Tautan, Review, Pengaturan, Akun. Gunakan grid/panel/card existing tanpa outer panel tambahan; placeholder isi boleh memperkirakan jumlah baris. Tugas memakai task_view dari initial shell settings (whitelist tambahan pada pembacaan existing, tanpa request baru), fallback board. Dokumen mempunyai folder+file dan Document Hub; loading folder mengikuti grid/list aktif. Pemeriksaan izin Calendar/status akun memakai placeholder ringkas agar tidak menggandakan panel halaman. Route loading generik bersifat netral, tidak menebak KPI/menu sebelum route diketahui. Tidak mengubah API/domain/schema/permission atau data pengguna.


## D53 FINAL — Back/Forward seluruh navigasi workspace — 3 Desember 2026

Permintaan pengguna memperluas D38: Back/Forward harus mengembalikan konteks, bukan hanya nama menu, termasuk folder Dokumen. Native browser history dipertahankan; setiap intent navigation menghasilkan satu entry atomic meski beberapa setter dipanggil. URL tetap view canonical. History payload hanya pointer UUID acak, metadata Next existing dipertahankan; snapshot privat (breadcrumb/nama, cursor, filter, tanggal, tab, draft) hanya dalam memori dokumen, account-bound dan maksimal256entry. Clear saat logout/account switch. Tidak sessionStorage/localStorage/IndexedDB/history JSON privat; setelah reload penuh/restart/eviction, detail lama fallback default, menu tetap mengikuti URL. Ini navigasi sementara, bukan persistence data produktivitas/offline edits.

Tugas/Notes editor memakai step saat dibuka dan replace saat mengetik agar Back/Forward memulihkan draft tanpa autosave/history perhuruf. Root editor pending/busy/idempotency tetap terpisah. Kalender target event diterapkan sekali pada entry pembukaan eksplisit, bukan pada setiap remount yang akan menimpa tanggal pengguna. Pergantian Drive source/path/mode/cursor dibatch, fetch lama tetap abortable. Riwayat tidak melewati auth/authorization server atau memberikan akses Drive baru. Full reload tidak menjanjikan pemulihan draft/folder privat; hal ini sengaja mengikuti batas cache memori SECURITY.

## D54 FINAL — List/card, ukuran kartu dan format catatan — 4 Desember 2026

Pengguna meminta file juga berbentuk card yang ukurannya dapat dipilih, Catatan memiliki list/card dan ukuran card, serta format tebal/miring/poin dan format pendukung. Drive grid kini menerapkan kartu pada file, bukan folder saja. Drive, referensi Document Hub dan Catatan memiliki ukuran Kecil/Sedang/Besar; ukuran hanya ditampilkan dalam mode kartu. Pilihan memakai existing account-bound memory navigation history D53, bukan storage browser atau preference lintas perangkat. Mobile tetap satu kolom bila ruang terbatas; tinggi/pratinjau kartu mengikuti ukuran.

Permintaan terbaru memperbarui batas plain-text-only presentasi Notes pada PRD/prompt05: toolbar teks sederhana (bold, italic, strikethrough, heading, bullets, numbered list, checklist, quote, inline code) dan pratinjau aman. Data tetap string content <=10.000 di Sheets dengan markup teks terbatas, bukan raw HTML/block editor. Renderer React meng-escape isi; tidak menginterpretasi URL/image/embed/HTML, tidak fetch source, tidak dangerouslySetInnerHTML. Checklist pada preview adalah representasi statis; ubah teks [ ]/[x] melalui editor. Format muncul pada kartu dan daftar; draft, validation, expectedVersion, server authorization, pending/commit dan conflict contract existing dipertahankan. Tidak mengubah physical schema, API, provider, scopes/dependencies, auth, export text semantics atau file Drive asli. Existing notes tetap dapat diedit sebagai teks; subset markup pada catatan lama dapat memperoleh presentasi format, source tetap sama. D54 tidak menjanjikan WYSIWYG, nested Markdown lengkap atau sinkronisasi Keep.

Audit awal: folder bukan Git repository; tidak init/reset atau menimpa referensi. Tidak membaca data BPS atau file pekerjaan lain. Local Next use-client guide dan React quality skill diperiksa. Bukti dan batas aktual pada phase-reports/05.md D54; tidak deploy/push/public sharing.

## D55 FINAL — Editor langsung dan alignment toolbar — 4 Desember2026

Pengguna menolak alur Tulis/Pratinjau D54, meminta format langsung dan list otomatis dilanjutkan saat Enter, serta memperbaiki alignment kontrol koleksi. D55 mengganti editor textarea/markup dengan Tiptap lokal, tanpa layanan/cloud editor: bold/italic/underline/strike/heading/bullet/ordered/checklist/quote/code, tombol aktif mengikuti seleksi, clear formatting, undo/redo, keyboard native editor. Enter pada list meneruskan item dan numbering; Enter pada item kosong keluar ke paragraf; Shift+Enter memberi baris baru dalam item. Checklist di editor dapat dicentang. Preview toggle dihapus. Paste selalu teks biasa tanpa memuat HTML/image/link clipboard.

Format baru disimpan sebagai prefix `worknest:note:v1\n` + JSON dokumen allowlisted dalam existing Notes.content string Sheets; maksimum serialized10.000 tetap server-enforced dan editor menolak transaksi berlebih. Plaintext/markup D54 lama tetap terbaca tanpa mass migration; hanya save intent pengguna menulis representasi baru. Empty note tetap string kosong. Adapter memvalidasi node/marks/attrs/depth<=12/node count<=2500; unknown/future/malformed payload fallback literal, bukan executable HTML. Renderer React fixed elements, bukan dangerouslySetInnerHTML. Search modul/global dan conflict latest memakai isi terbaca, bukan metadata JSON. Export mempertahankan string content termasuk representasi JSON baru (bukan HTML), sehingga reader versi lama tidak cukup untuk presentasi format baru; jangan rollback reader diam-diam. Tidak ada schema header/control-provider/API/scope change. Tidak menambahkan block/media/collaboration/AI editor.

Tiptap packages3.35.1 stabil diverifikasi npm dan official docs, pin exact+lockfile; dynamic import hanya saat editor dibuka dan immediatelyRender:false untuk SSR. Shell/catatan card tidak menginisialisasi editor peritem. Validation/write/idempotency/version/auth/account-memory/logout/pending existing tetap.

Document filter memakai shared grouped view/size control; aturan label generik tidak lagi meregangkan ukuran. Controls44px, top/bottom sejajar saat satu baris; wrap terkontrol pada ukuran menengah/mobile. Notes view/size dipindahkan ke filter panel yang sama, bukan menggantung di luar. Ukuran card dan account-bound navigation memory D53 tetap.

## D56 FINAL — Slider ukuran kartu dan skeleton Catatan — 4 Desember2026

Pengguna meminta dropdown ukuran yang tidak simetris diganti geser kiri/kanan dan skeleton Notes sesuai tampilan aktual. Shared CardSizeControl kini native range horizontal (kiri kecil, tengah sedang, kanan besar), tanpa label/dropdown bertingkat; endpoint ikon kecil/besar dekoratif, accessible name dan aria-valuetext, Home/End/Arrow keys native. Tiga ukuran existing dipertahankan agar compatible dengan cardSize state D54/D53, tidak menambahkan preference server. Berlaku pada Notes, Document Hub dan Drive; list menyembunyikan slider, ukuran sebelumnya tetap tersedia saat kembali grid. Target tinggi44px sejajar layout switch, responsive wrap tetap bounded.

Notes skeleton baru memakai struktur produktivitas yang sama: heading+add di luar filter panel, search/status/grouped view-slider di satu panel, selection row, grid/list dan card-size classes existing. Membaca Notes.layout/Notes.cardSize dari memory navigation store yang sama; fallback pertama grid/medium. Tanpa outer white panel tambahan dan tanpa undefined grid size yang membuat kartu full-width. Placeholder grid6item hanya estimasi, bukan jumlah catatan; role/status/reduced motion existing tetap, visual aria-hidden dan noninteractive. Tinggi heading/selection dan wrapping mobile mengikuti loaded frame. Tidak API/domain/schema/dependency change, tidak Google write, tidak disk cache/deploy/public sharing.

## D57 FINAL — Audit penggunaan, tahap prioritas tinggi — 4 Desember2026

User mengizinkan revisi berdasarkan audit setelah verified baseline backup before-audit-revisions-20261204-135130-WITA. User secara eksplisit memilih mempertahankan Inbox tanpa proyek/area/tanggal; tugas boleh juga ada pada Hari ini/Fokus. Tidak menambahkan planned_date atau mengubah deadline demi klasifikasi. Copy penjelasan ditambahkan pada Inbox; aturan data tidak diubah.

Tahap ini memperbaiki DATE_ORDER pada editor Tasks/Projects sebelum request: error dekat tanggal dan aria-invalid/description. Server tetap validator otoritatif. DATE_ORDER response juga dipetakan ke pesan spesifik; fallback penolakan isian berbeda dari layanan5xx. Link koneksi hanya untuk known account/permission errors. Ambiguous save tetap pending, tidak dianggap sukses.

Beranda: urutan DOM dan skeleton menempatkan To-do sebelum Fokus, kolom kerja independen dari kolom Agenda, KPI dipadatkan desktop/mobile, Fokus tanpa minimum tinggi dan carry sebelumnya collapsed. Agenda preview3entry dan tombol semua bila lebih; Calendar tetap sumber penuh. Tidak schema/provider/scopes/dependency/deploy atau Google data cleanup. Audit medium/low belum diklaim selesai: Referensi/Pintasan dan Drive layout, Area navigation, narrow board/search empty, trash pagination, deletion consistency, Account advanced, icon labels/terminology/routines/quick add. Kerjakan tahap berikut dengan gate terpisah, pertahankan backup.

## D58 FINAL — Panel beranda sejajar dengan daftar panjang — 4 Desember2026

User meminta container tetap rapi/simetris saat item bertambah, memperbarui independent-column arrangement D57. Ganti dua tumpukan kolom independen dengan dua paired rows: Hari ini/Agenda, Fokus/Tenggat; Inbox full-width di bawah. DOM mengikuti visual row order dan skeleton memakai struktur yang sama. Desktop grid3:2 stretch perpasangan sehingga top/bottom sejajar; <=900px menjadi stack natural, focus mode satu kolom. Row height mengikuti konten bounded, bukan fixed clipping atau menyamakan seluruh panel kosong dengan global minimum besar.

Hari ini menampilkan5tugas pertama dari existing sorted todos; count tetap total, tombol Lihat semua memuat total dan jumlah ditampilkan bila >5, menuju daftar Tasks existing tanpa hapus/filter data diam-diam. Agenda3entry, Tenggat4entry, Focus3slot existing. Draft input tetap dapat bertambah namun region native scroll maksimal156px agar form tidak membesarkan panel tanpa batas. Long display titles dibatasi3baris/overflow-wrap dengan full text tetap di DOM/accessibility; task inline input tetap editable. Tidak melakukan API/domain/schema/provider/data changes, tidak offline cache, no deployment. Backup sebelum audit dipertahankan.

## D59 FINAL — Scroll internal tiap daftar beranda — 4 Desember2026

User memilih seluruh item yang sudah dimuat terlihat melalui scroll percontainer, menggantikan preview5/3/4 D58. Hari ini, Agenda, Tenggat render seluruh item hasil query/filter existing; daftar internal native overflow-y:auto max320px desktop/300px mobile, scrollbar-gutter:stable, tanpa tinggi minimum untuk data kosong. Heading dan aksi tetap di luar list. Fokus tetap kontrak3slot, region named/tabbable dengan batas320px; drafts scroll156px existing. Paired row alignment/skeleton D58 dipertahankan. Link ke Tasks/Calendar tetap shortcut, tidak lagi dibutuhkan untuk membuka item yang dipotong preview. Tidak memuat agenda di luar rentang7hari atau fetch tambahan, tidak mengubah data/schema/API/writes. Ini bukan virtualized5000row performance claim.

## D60 FINAL — Spacing Inbox, urutan KPI, input jam langsung, kolom Tugas — 4 Desember2026

User meminta spasi Inbox diperbaiki, Selesai hari ini ditukar dengan Referensi tersimpan, opsi waktu tanpa Seharian, shape/alignment daftar dan popover rapi. KPI kini Tugas aktif/Proyek terbuka/Selesai hari ini/Referensi tersimpan, icon/tone/count/action ikut metric aslinya; skeleton tones sesuai. Inbox helper ke form16px, input/tombol44px radius10 sejajar, gap12.

To-do options memakai date opsional + input time opsional langsung tanpa selector mode. Time kosong tetap null pada payload agar deadline date-only historis tidak diam-diam diberi jam; jam terisi mensyaratkan tanggal, local error menahan save jika tanggal kosong. Clear date membersihkan time; clear time mempertahankan date. Tidak mengubah Task_schedule representation, timezoneVersion/CAS/serialization/DST validation. Existing date-only semantics tetap didukung server/Calendar; hanya alur pemilihan Seharian di UI yang dihapus. Tidak mengarang default jam.

Popover field44px width100% box-sizing border-box/radius10/gap16, action44px left align. TaskList grid kolom selection44/completion44/title flexible/status120/date140/actions80, slot tanggal tetap ada saat kosong dengan dash+accessible Tanpa tenggat; status shape120x32. Mobile<=900px title/status/date ditumpuk di kolom title, aksi tetap kanan, tidak horizontal overflow. Checkbox selection dibungkus target label44px. Tidak schema/provider/API/deps/deploy/data cleanup.

## D61 FINAL — Bahasa lugas dan status Tugas bisa langsung diubah — 4 Desember2026

User menilai D60 merusak tampilan, meminta metadata agak ke kanan, select-all align dengan row dan status dapat diklik. TaskList status kini native select4opsi (todo/in_progress/done/cancelled), visible native arrow,44px target/accessible per-task label. Memakai existing Tasks update/send(UUID/expectedVersion/account auth); controlled value dari snapshot, disable saat pending/busy/deleted. Penolakan mempertahankan status lama, success mengikuti snapshot; tidak optimistic success atau command baru. Active filter dapat menghilangkan item yang baru done/cancelled secara sah.

List negative horizontal margins dihapus agar row dan filter memakai gutter yang sama. Header select-all44px gridcell sama dengan row selection44px; checkbox18px center. Metadata desktop status132/date124/action44 (mengurangi ruang kosong action80lama sehingga status/tanggal bergeser kanan), title fleksibel; mobile stack semula dipertahankan, rowpadding10px0. Bahasa halaman utama/menuTambah/empty task/empty notes/Inbox diganti kalimat fungsional: contoh intro Tugas 'Lihat tugas, ubah status, dan atur tenggat.' dan overview 'Tugas dan jadwal hari ini.'; completion feedback 'Tugas selesai.' tanpa slogan langkah kecil. Tidak mengubah judul/isi data pengguna atau melemahkan pesan status ambiguity/conflict/security.

## D62 FINAL — Jarak tanggal dan teks status — 4 Desember2026

User meminta tanggal lebih ke kanan dan teks status centered. Desktop date column108px menggantikan124px sehingga kolom metadata bergeser16px ke kanan, tambahan padding-left16px pada date memberi jarak dari status. Native select text-align/text-align-last:center dan padding simetris8px; opsi/command/state tetap. Mobile tidak diberi padding tanggal tambahan. CSS-only, tanpa data/API/dependency changes.

## D63 FINAL — Header Tautan dan Review ringkas — 6 Desember 2026

Permintaan pengguna: hilangkan judul Tautan cepat agar isi naik, sederhanakan container Review di atas KPI. Baris heading QuickLinks dihapus; tombol Tambah tautan pindah ke baris filter. Entri/fitur QuickLinks tetap tersedia. Review memakai header tanpa panel, judul Review mingguan dan periode; date picker serta navigasi minggu satu baris pada desktop, wrap pada mobile. Tidak mengubah data/server/API/dependensi.

## D64 FINAL — Kartu selesai/dibatalkan mudah dikembalikan — 6 Desember 2026

User meminta tugas selesai/dibatalkan tetap mudah direvisi ketika salah pindah. Penyebab kartu hilang adalah filter Aktif, bukan larangan server untuk reopen. Default status Tugas menjadi Semua status. Pada papan, setelah commit perpindahan berhasil dan filter status akan menyembunyikan tujuan, filter otomatis menjadi Semua status. Filter eksplisit Aktif tetap tersedia; ditambah filter Dibatalkan. Pending/rejected writes tidak mengubah filter; status mengikuti snapshot committed. Ini memperbarui perilaku penyembunyian yang dicatat D61, bukan perubahan state machine server. Filter query/scope tetap berlaku.

## D65 FINAL — Hapus to-do langsung dan bahasa Indonesia/Inggris — 6 Desember 2026

Permintaan eksplisit pengguna memperbarui P07 (bahasa lain sebelumnya later): aplikasi workspace menyediakan Indonesia (`id-ID`) dan Inggris (`en-US`). Pilihan berada di Pengaturan → Workspace → Bahasa, menggunakan Settings.locale yang sudah ada di Sheets; perubahan baru berlaku setelah commit berhasil. Validator hanya menerima dua locale ini. Tidak mengganti locale native spreadsheet, ID/enum command, zona waktu, atau menerjemahkan isi tugas/catatan/nama file pengguna. Tidak ada layanan terjemahan eksternal. String UI memakai katalog lokal dan React context; format tanggal dan html lang mengikuti preferensi. Shell membaca field locale melalui readSettings existing. Frasa konfirmasi destruktif KOSONGKAN/HAPUS DATA APLIKASI tetap literal sesuai kontrak server.

To-do Hari ini: tombol Trash selalu tampil di ujung luar baris tersimpan dan draft, terpisah dari popover titik tiga. Saved delete tetap memakai Tasks delete(UUID,expectedVersion) dan lock existing; kegagalan/pending tidak menyembunyikan tugas secara optimistis. Hapus draft hanya mengubah state lokal; baris terakhir dikosongkan dan tetap tersedia. Tidak membuat tombol palsu atau menghapus source Drive/Calendar.


## D66 FINAL — Sampah workspace terpusat — 7 Desember 2026

Pengguna menyetujui implementasi hasil audit Sampah. Tambah menu Sampah desktop/mobile untuk Areas, Projects, Tasks, Subtasks, Notes, DailyLogs, QuickLinks, Documents metadata dan Reflections, memakai snapshot serta command restore existing. Pencarian, filter jenis, pagination20, tanggal dihapus/deadline30hari dan penjelasan parent/duplicate/expired. Retensi30hari tetap; boundary server restore kini >=30hari agar konsisten dengan purge. Tidak ada restore massal, hapus permanen manual, rekonstruksi tautan proyek, migrasi/schema/provider/scope baru. DailyFocus/Relations internal tidak menjadi entri mandiri. Drive asli, Calendar dan account deletion tetap terpisah. Known commit baru menghilangkan entri; pending/conflict mempertahankannya. State per akun dan katalog Indonesia/Inggris existing dipertahankan.


## D67 FINAL — Buat folder dan salin link Drive — 7 Desember 2026

Pengguna meminta pembuatan folder dan opsi salin link folder pada Dokumen. Memperbarui larangan folder writes D29 hanya untuk create folder pada akun workspace melalui drive.file existing, bukan rename/trash/move folder. New-folder destination: current folder; root Drive saya jika dipilih; Files workspace pada mode aplikasi tanpa folder. Root shared/all bukan tujuan konkret dan tombol disabled sampai folder dibuka. Akun tambahan tetap metadata-only untuk create; tidak menaikkan scope atau menambah upload sekunder. Salin link tersedia di kartu/list/current folder untuk semua sumber; tidak mengubah sharing/permissions. Clipboard gagal menyediakan field manual.

Create server-only dengan parent capability/type/access/version recheck, input validation, auth/CSRF/workspace key existing, durable coordinator/idempotency, pre-generated folder ID dan known response validation. Unknown freezes/checking tanpa retry. Parent version adalah validasi snapshot sebelum create, bukan klaim CAS atomik terhadap edit langsung Google. Tidak DB/schema/provider/dependency baru, tidak auto-sharing atau live cleanup.

## D68 FINAL — Akses cepat folder/file dan upload ke folder terpilih — 7 Desember 2026

Pengguna mengonfirmasi kedua alur: simpan folder/file Drive yang sudah ada sebagai akses cepat dan buat folder/upload dari aplikasi. Dokumen menampilkan Simpan akses cepat per item dan folder aktif. Metadata diperiksa server pada sumber akun yang dimiliki pengguna; entri Documents external_link + Relations typed pointer dibuat satu commit dan otomatis favorit. Folder akses cepat membuka penjelajah internal dengan sumber dan folder yang tepat, termasuk setelah reload. File tetap dibuka lewat editor/viewer Google resmi; tidak mengklaim native content editor atau bypass autentikasi Google.

Tidak ada physical header/schema-version migration: Relations menambah source_type=document, target_type=drive_item, relation_kind=reference dan target_id JSON tepat {source,fileId,mimeType}; source adalah workspace atau UUID koneksi Drive pemilik. Typed pointer server-only; client tidak boleh menciptakan/mengubahnya langsung. Retention menghapus pointer saat Document dipurge. Penghapusan shortcut tetap metadata-only, Drive asli tetap; restore memeriksa duplicate shortcut aktif. Reader lama yang tidak memahami enum ini tidak boleh dipakai setelah data baru dibuat. Sheets tetap satu-satunya DB produktivitas.

Upload memakai folder aktif akun workspace (default Files workspace; Drive saya root didukung), parent capability/version diperiksa server dalam lane existing, parent masuk idempotency hash dan provenance Drive appProperties.pw_parent untuk recovery partial link. Result memvalidasi actual returned parent. Recovery lama tanpa marker tetap menggunakan Files workspace. Format PDF/PNG/JPEG/TXT dan batas3MiB tetap. Akun Drive tambahan tetap metadata-only untuk create/upload; tidak menambah grant. Tidak auto-sharing, move/copy konten, folder deletion, deployment atau resource berbayar.

## D69 FINAL — Ikon ringkas akses cepat dan salin link — 7 Desember 2026

Pengguna memilih mengubah aksi akses cepat dan copy link menjadi ikon agar tidak memenuhi teks. Pertahankan fitur D67/D68; tombol Simpan akses cepat menjadi BookmarkPlus, status tersimpan BookmarkCheck, copy Copy dan sukses Check. Semua memiliki tooltip dan accessible name serta target44px. Pesan sukses copy diumumkan sr-only, fallback clipboard manual tetap terlihat bila gagal. Tidak mengubah data/API/grant/persistensi.

## D70 FINAL — Ikon folder di dalam kartu — 7 Desember 2026

Pengguna meminta ikon akses cepat dan salin link berada di dalam kartu. Folder card/list wrapper menjadi positioning container; aksi diletakkan kanan atas dalam permukaan kartu, ruang konten disediakan agar ilustrasi/nama tidak tertutup. Tombol tetap sibling dari tombol buka folder, bukan nested interactive controls. Tidak mengubah fungsi/data/API/grant.

## D71 FINAL — Navigasi halaman Sampah ringkas — 7 Desember 2026

Pengguna menolak pagination Halaman1/78 yang merepotkan. Ganti menjadi satu baris ringkas panah sebelumnya, native dropdown nomor halaman untuk lompat langsung, total halaman dan panah berikutnya. Tidak menampilkan navigasi bila hanya satu halaman. Accessible labels/tooltips dan target44px dipertahankan. Pencarian/filter tetap reset ke halaman1, jumlah20entri per halaman serta data/restore unchanged.

## D72 FINAL — Google Tasks opsional, tugas pilihan — 7 Desember 2026

Pengguna meminta integrasi Google Tasks dipasang sebelum deploy. Menambah Google Tasks sebagai layanan sinkronisasi opsional, bukan mengganti Google Sheets primary workspace DB. Satu daftar Google Tasks yang dipilih, tugas workspace ditautkan satu per satu. Sinkronisasi eksplisit saat menekan Sinkronkan, bukan background/realtime. Judul, notes/deskripsi, tanggal (date-only) dan selesai/belum selesai disinkronkan; in_progress lokal dipertahankan saat Google needsAction, cancelled tidak dikirim. Jam, Area, Project, prioritas, fokus dan recurrence tetap lokal. Tidak auto-import seluruh akun, delete propagation, tasklist creation, assigned-task/subtask import atau bulk sync.

Google Tasks OAuth incremental consent memakai scope tasks, PKCE/state/nonce/expectedBinding server existing; token tetap server-only. Relations menambah target_type=google_task untuk source_type=task, reference, target JSON tepat {listId,taskId,etag,localHash,remoteHash}. Satu link aktif per task, remote task unik dan satu list untuk seluruh link aktif; metadata di Sheets, tidak di control DB alternatif. Reader lama tidak boleh membaca enum baru. Expected Task/Relation versions + remote ETag dan baseline hashes mendeteksi konflik; saat kedua sisi berubah pengguna memilih versi secara eksplisit. Unlink hanya soft-deletes relation; kedua task tetap. Hapus workspace Task tidak menghapus Google task; restore dapat memakai tautan yang masih ada selama retensi.

Tasks insert tidak memiliki client-generated stable task ID/idempotency key pada REST. Semua POST/PATCH melalui durable lane existing, submitted sebelum external write, tanpa retry ambigu. Respons create/update yang diketahui diverifikasi lalu metadata Sheets di-commit. Jika Google success tetapi Sheets/control outcome gagal, operasi tetap202/checking dan lane frozen; tidak membuat task Google kedua. Belum ada recovery otomatis baru untuk partial Google Tasks; jangan mengklaim live gate PASS sebelum consent dan provider checks. Tidak mengganti provider, tidak physical migration, tidak auto-enable Google API/cloud resources atau deploy.

## D73 FINAL — Sampah folder Drive eksplisit — 7 Desember 2026

Pengguna meminta hapus file/folder dari Dokumen, khususnya folder yang sebelumnya tidak punya aksi. Memperbarui larangan trash folder D35/D67 untuk satu folder yang dipilih secara eksplisit, melalui PATCH labels.trashed=true existing conditional v2 API. Bukan permanent-delete, bukan loop recursive-delete atau recursive child listing. Efek Google terhadap isi folder dijelaskan sebelum konfirmasi; pengguna mencentang pengakuan dampak lalu menekan Pindahkan folder ke Sampah. Hapus entri akses cepat tetap metadata-only terpisah.

Proteksi server menolak DB aktif, pointer folder workspace/Files, serta ancestor aktual DB (bounded parent-chain v2 isRoot). Kegagalan membuktikan ancestor chain menolak aksi; tidak fallback hapus. Tidak bergantung hanya pada marker appProperties, nama folder atau flag client. Root/izin canTrash/version/ETag diperiksa. Sumber tambahan tetap owner-bound dan membutuhkan grant pengelolaan metadata existing bila belum ada; tidak menambah scope baru. Shared/foreign folder tanpa kemampuan provider tetap ditolak. Rename folder tidak ditambahkan. Ikon menu di dalam kartu/list mempertahankan copy/bookmark.

Tidak menjalankan penghapusan pada file/folder Google asli dalam implementasi/test. Original references tetap. Tidak mengklaim perlindungan atomik terhadap manual Google moves yang terjadi setelah pemeriksaan parent chain; baseline larangan concurrent manual edits dan pending semantics tetap. Tidak auto-trash parent workspace atau folder lifecycle.

## D74 FINAL — Sembunyikan kartu terminal dan hapus hint catatan — 7 Desember 2026

Pengguna meminta tugas selesai/dibatalkan otomatis hilang dari tampilan kartu agar tidak penuh, serta menghapus teks Enter pada editor note. Memperbarui D64: default Tasks status kembali Aktif. Confirmed move ke done/cancelled tetap pada filter Aktif, tidak auto-switch ke Semua status. Kartu hilang berdasarkan snapshot committed; rejected/pending tetap terlihat. Filter Selesai/Dibatalkan/Semua status dipertahankan untuk melihat/mengoreksi/reopen, tidak soft-delete/archive otomatis. Selection entri yang keluar dari filter setelah perubahan status dikosongkan agar bulk action tidak menyertakannya secara tak sengaja. Papan mempertahankan kolom sebagai drop target. Teks hint Enter di note editor beserta aria-describedby yang merujuknya dihapus; perilaku keyboard/list editor tetap.

## D75 FINAL — Kartu terminal sampai akhir hari & Tasks API enabled — 7 Desember 2026

Owner memperjelas D74: selesai/dibatalkan tidak langsung hilang. Pilihan eksplisit sampai akhir hari ini menurut zona waktu workspace. Default Tasks menjadi current (Aktif + selesai/batal hari ini): todo/in_progress selalu tampil, done dari completed_at pada hari lokal yang sama, cancelled dari server cancellation timestamp pada hari lokal yang sama. Pergantian hari mengikuti clock workspace existing; tidak timer24jam, tidak auto-delete/archive. Filter Aktif murni, Selesai, Dibatalkan, Semua status dan Sampah tetap tersedia. Hanya task list/board memakai current; due/focus/overview rules lain tidak diperluas.

Task cancelled timestamp disimpan dalam Relations server-only target_type=task_cancelled, source_type=task, reference, target JSON {at:ISO timestamp}, dalam batch Task yang sama. Tetap saat edit judul/metadata; reopen soft-deletes stamp dan cancel lagi membuat stamp baru. Legacy cancelled rows tanpa stamp memakai updated_at sebagai best-known timestamp (bukan klaim histori status); edit pertama mempertahankan waktu legacy sebelum edit. No physical schema/version migration, readers lama harus diperbarui sebelum data enum baru. completed_at tetap khusus done. Selection bulk hanya mencakup row yang masih terlihat.

Owner meminta aktivasi Google Tasks API. Google Cloud project Personal Workspace Dev / articulate-rain-516305-p9 sekarang visibly Enabled (Disable API control tersedia). Tidak menambah billing/free trial/credential/IAM atau menerima Terms baru. Server metadata-only Tasks request fields=kind berhasil;1dari2akun uji memiliki Tasks scope. API-availability gate PASS, bukan bukti actual create/push/pull/If-Match/partial recovery. Provider write verification D72 tetap PENDING.

## D76 FINAL — Jarak label Google Tasks — 7 Desember 2026

Pengguna meminta label dan input Google Tasks tidak mepet. Panel memakai label flex-column gap10px, form row/column gap24px, margin vertikal8px dan line-height1.5; kontrol tetap full-width tanpa margin tambahan. Scoped ke Google Tasks, tidak mengubah form lain/fungsi sinkronisasi.

## D77 FINAL — Ambil tugas Google yang sudah ada — 7 Desember 2026

User menemukan bahwa tugas yang dibuat langsung di Google tidak muncul. D72 hanya two-way untuk link yang awalnya dibuat dari web, belum inbound onboarding. User meminta inbound Google→workspace; tambahkan Ambil dari Google Tasks, daftar100/page (showCompleted/showHidden true, showDeleted/showAssigned false), pilihan tugas dan Tambahkan ke workspace. Tidak auto-import seluruh akun/background sync. Tugas imported dibuat satu batch bersama google_task link, memakai ID remote yang sama untuk sinkron berikutnya. Pasangan remote/list yang masih linked (termasuk source task di Sampah) tidak diduplikasi; restore/unlink tetap keputusan terpisah. Assigned/subtasks/oversize unsupported ditandai, bukan dipotong. Paginasi cursor bounded dan source list existing pinned tetap.

Import read-only terhadap Google; writes hanya Tasks+Relations di Sheets melalui lane/idempotency/expectedVersion0. Remote ETag dari daftar diperiksa ulang pada GET sebelum commit; changed→conflict, unsupported/deleted→tolak. Internal Tasks/import_google_task boleh mengisi completed_at dari tanggal selesai Google yang valid, bukan waktu import; client generic tidak boleh memalsukannya. Completed lama tetap tersedia di filter Selesai sesuai D75. Tidak ada physical migration/scope/provider/dependency baru.

Test-only dedicated synthetic Google Tasks list+task created for provider verification; receipts private metadata only, artifacts retained and not deleted. Real provider + real Neon coordinator tested separately from synthetic Sheets repository; no real workspace Sheets read/write. Product still selects existing list and does not create lists automatically. Do not call separate provider+UI proofs a real production end-to-end result.


## D78 — FINAL — Logo untuk membuka sidebar (7 Desember 2026)

Permintaan pengguna: saat sidebar diciutkan, tombol panah hide hilang; klik logo Worknest untuk memperluas kembali. Rail ikon navigasi tetap. Logo menjadi native button berlabel Perluas sidebar dengan fokus keyboard; mutasi tetap melalui Settings.sidebar_collapsed/version/commit existing. Jarak kosong bekas tombol di rail dikurangi. Tidak ada perubahan data/schema/provider atau deployment.


## D79 — FINAL — Transisi sidebar (7 Desember 2026)

Revisi D78: width/padding sidebar dan margin konten memakai transisi240ms identik; teks fade, tinggi judul grup dan jarak navigasi dianimasikan. Ukuran logo dipertahankan agar tidak berubah skala saat toggle. prefers-reduced-motion tetap menonaktifkan transisi. Tidak mengubah kontrak persistensi Settings atau menandai sukses sebelum commit.


## D80 — FINAL — Rail simetris dan logomark (7 Desember 2026)

Collapsed sidebar memakai aset logomark.svg tersendiri melalui BrandLogo compact, bukan crop horizontal wordmark. Logo dan nav icons dipusatkan pada area isi rail yang sama; span label collapsed width0 agar tidak menggeser flex centering. Expanded logo tetap horizontal; D79 transition tetap.


## D81 — FINAL — Tutup menu aksi Drive dari luar (7 Desember 2026)

Dropdown aksi file/folder menutup saat pointerdown di luar menu, termasuk tombol aksi item lain, dan Escape mengembalikan fokus ke summary. Klik di dalam tetap bekerja; konfirmasi/mutasi Sampah tidak berubah. Listener hanya aktif saat native details terbuka, cleanup saat tertutup/unmount.

## D82 — FINAL — Web Push opt-in perangkat (7 Desember 2026)

Permintaan pengguna memperluas PWA dari shell-only untuk menerima notifikasi sistem desktop/mobile. Tambahkan Web Push opsional, bukan offline edits/background synchronization produktivitas. Tahap ini mengirim pengingat tenggat Tasks yang sudah ada di Sheets: pada jam deadline tersimpan, atau09.00 zona workspace untuk all-day; tick60detik, bounded catch-up15menit, tidak mengirim deadline sebelum perangkat opt-in. Done/cancelled/deleted dilewati. Agenda Calendar dan pengaturan lead-time khusus belum menjadi cakupan dispatcher ini.

Aktivasi/tes/nonaktif lewat lonceng; izin native hanya melalui klik. VAPID public key adalah identitas aplikasi publik, bukan Google credential. VAPID private key hanya server; lokal di ignored .local-control/web-push.json0600, deployment nanti melalui env server. Subject lokal memakai domain reserved example.com untuk development; konfigurasi hosting harus memakai contact pengelola. Manifest standalone dan worker statis ditambahkan; worker tidak cache/menyimpan workspace, tidak menerima arbitrary notification URL atau menampilkan payload title. Banner hanya generic, tujuan tetap Tasks. Izin per perangkat dan kebijakan browser/OS tetap berlaku.

Neon provider kontrol existing menyimpan subscription terenkripsi+endpoint hash, session/account pointer, version, idempotency receipt, delivery fingerprint/stage. Tidak menyimpan Tasks, Notes, deadline, judul atau payload produktivitas. SQL atomic expectedVersion+operationId, stale/cross-account reject, max10routing aktif/account. FK sessions/credentials menghapus routing saat logout/lifecycle/control retention existing; dispatcher juga memeriksa sesi, revocation dan pointer ready sebelum send. Idle24jam/absolute7hari existing mengakhiri penerimaan; tidak silent extension. Endpoint https provider allowlist, test-send rate3/min. Submitted receipt diklaim atomic sebelum network; accepted berarti diterima provider, bukan bukti tampil OS; timeout/unknown tidak diretry untuk fingerprint sama.404/410 retires endpoint. Bulk cleanup global tidak ditambahkan ke dispatcher.

Penjadwal lokal npm run push:watch hanya hidup selama proses/laptop aktif; tidak menjanjikan always-on hosting/exact-alarm. Hosted scheduler/HTTPS/deploy perlu fase deployment terpisah. Capacity tick100active routing; production scaling/hosted scheduling bukan gatePASS dari hasil lokal. Tidak menambah layanan berbayar/provider baru atau auto-deploy.

## D83 — FINAL — Dokumen mobile dua kolom dan thumbnail privat (7 Desember 2026)

Permintaan pengguna memperbarui larangan private preview lama hanya untuk thumbnail raster yang disediakan Google. Jelajahi Drive dan Documents tersimpan grid dua kolom pada <=600px (list mode tetap list). Kartu/folder dipadatkan, slider ukuran disembunyikan pada mobile, copy/bookmark folder yang sempit dipindah ke overflow menu dan tetap ada pada desktop. Branding, ikon dan ilustrasi aplikasi sendiri dipertahankan; isi/nama data screenshot referensi tidak dijadikan fixture.

Thumbnail read-only berasal dari metadata Google untuk exact file/source yang diotorisasi server. Token dan short-lived thumbnailLink tidak dikirim browser. GET same-origin memvalidasi session/workspaceKey/account-source, melindungi DB aktif, https lhN.googleusercontent.com allowlist, tanpa redirect, timeout10s, max1MiB, PNG/JPEG/WebP signature; SVG/HTML ditolak. private/no-store, CORP same-origin; tidak memakai Next public image optimizer atau cache worker. Lazy load; file tanpa akses content/thumbnail memakai ikon jenis file. Tidak menambah OAuth scope atau public sharing; grant metadata-only tidak dianggap grant content. Bukan native document/PDF editor atau full original-file preview.

D83 refinement: mobile dropdowns anchor within viewport. D81 listener timing updated: listener is mounted with the component and guards details.open, removing the async toggle race on rapid outside clicks; cleanup on unmount remains.

## D84 — FINAL — Header dan kartu folder mobile ringkas (7 Desember 2026)

Akun Drive+refresh dipisahkan dari primary actions ke kelompok kanan atas sejajar. Pada <=767px, judul/email di kiri (email ellipsis dengan full title), kedua ikon44px di kanan, Folder baru/Upload file satu baris penuh di bawah. Tidak memindahkan kontrol ke luar panel Drive atau mengubah account/source/refresh semantics.

Folder grid mobile tetap2kolom, kartu min-height190px, nama max2baris di bagian atas, overflow menu di kanan dan ilustrasi proporsional di tengah; copy/bookmark tetap tersedia melalui menu. Petunjuk mode panjang di bawah pencarian dihapus dari area utama; penjelasan account/upload destination dipertahankan pada disclosure Akses file dan pergantian akun. CTA folder upload dipendekkan menjadi Folder upload. Desktop metadata tetap. Tidak Google writes/schema/dependency/auth/provider/deploy.

## D85 — FINAL — Kembalikan nama folder di bawah (7 Desember 2026)

Koreksi pengguna atas D84: nama folder harus tetap di bawah ilustrasi. Mobile label order kembali normal, full text width tanpa padding ruang menu pada label; ruang ikon khusus di atas kartu52px, ilustrasi tengah dan label2baris di bawah. Kartu min-height216px. Berlaku juga folder terlindungi dengan copy/bookmark tanpa menu sehingga ikon tidak menimpa nama. Header kanan atas dan teks ringkas D84 tetap mengikuti permintaan sebelumnya. Tidak data/auth/API/deploy change.


## D86 FINAL — Handoff source GitHub privat — 14 Desember 2026

Pengguna secara eksplisit meminta source penuh diunggah ke GitHub untuk pembimbing. Izin terbatas pada repo privat terpisah `worknest`, branch pengembangan `dev`; tidak mengubah repo lama berbasis Apps Script, tidak deployment/public sharing/collaborator otomatis. Snapshot terpisah mempertahankan seluruh source aplikasi, SQL, test dan tooling; kredensial, sesi, backup, build, screenshot evidence dan referensi visual pihak ketiga dikecualikan. README handoff menjelaskan demo dan batas konfigurasi integrasi. Lockfile snapshot memperbaiki satu dependensi transitif minimatch untuk gate keamanan; source aplikasi dan folder kerja asal tidak diubah. Lihat SOURCE_HANDOFF.md.


## D87 FINAL — Target hosting Cloudflare — 14 Desember 2026

Pengguna memilih Cloudflare untuk hosting berikutnya, menggantikan target Vercel dalam dokumen lama. Deployment belum diminta saat keputusan ini dibuat. Adaptasi runtime Next.js, OAuth/callback, secrets, koordinasi multi-instance dan scheduler harus diuji pada Cloudflare sebelum deployment dinyatakan selesai; bukti lokal atau Vercel historis tidak menggantikannya. Sheets sebagai DB utama dan kontrak server-only tokens tetap.

## D88 FINAL — README dan akses source publik — 14 Desember 2026

Pembimbing mendapat Not Found karena repo privat. Setelah ditawari mempertahankan privat dengan undangan atau membuka repo, pengguna memilih mengubah repo menjadi publik. Izin berlaku untuk source repo worknest setelah audit ulang file dan riwayat commit; tidak memberi izin deployment, publikasi data Google, secrets atau referensi screenshot pihak ketiga. README ditulis ulang sebagai pengantar proyek, fitur, cara clone/run/demo, konfigurasi integrasi, perintah tes dan status hosting. Dokumen handoff privat tetap sebagai histori; keputusan ini memperbarui visibilitasnya.
