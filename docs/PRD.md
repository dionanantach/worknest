# Product Requirements — Personal Workspace

Status: baseline implementasi v1.0, 30 November 2026. Working title dapat berubah. Keputusan teknologi mengikuti [DECISIONS](DECISIONS.md); mekanisme yang belum terbukti mengikuti [spike](FEASIBILITY_SPIKE.md).

## Tujuan dan pengguna

Ruang pribadi untuk merencanakan hari, mengelola tugas/proyek, menemukan dokumen, mencatat aktivitas, dan merefleksikan progres dengan data workspace di Google Sheets milik sendiri. Pengguna awal: individu dengan pekerjaan, belajar dan urusan personal yang tersebar di Calendar, Drive dan catatan. Bukan HR dashboard walaupun referensi visual berasal dari HR tools.

Multi-user berarti akun A dan B memakai aplikasi yang sama dengan data masing-masing, bukan berkolaborasi dalam workspace. MVP satu akun Google = satu workspace aktif. Pengguna tidak perlu mengisi spreadsheet secara manual atau membuat tab sendiri.

Keberhasilan: pengguna dapat login, setup tanpa duplikasi, menyimpan tugas dan menemukannya lagi lintas perangkat; mengelola agenda primary Calendar; menyimpan file Drive/tautan; menutup hari dengan log dan refleksi. Tidak ada klaim persentase peningkatan produktivitas sebelum diukur.

## Scope yang mengikat

MVP produk lengkap = G00–G07 selesai. G03 adalah checkpoint functional core; G05 menuntaskan fitur pengalaman; G07 hanya kesiapan release. Kalender opsional tetapi database Sheets membutuhkan izin Drive minimal.

| Modul | MVP yang harus ada | Later / di luar MVP |
|---|---|---|
| Onboarding | Google sign-in, izin drive.file, resume setup, timezone/week start, satu spreadsheet per akun | Banyak workspace, import workspace arbitrer |
| Overview | Greeting, tiga fokus, tugas hari ini/terlambat, agenda, dokumen terbaru, quick add | Custom drag dashboard, analytics mendalam |
| Areas | CRUD, ikon/warna, archive, filter | Hierarki area bertingkat |
| Projects | CRUD, area opsional, status, tanggal, progress derived dari task | Dependency, Gantt, portfolio tim |
| Tasks & Subtasks | CRUD, status/priority, tanggal, area/project opsional, subtask, filter/sort/search judul, archive/trash restore 30 hari | Recurring task, automasi, bulk operations rumit |
| Calendar | Optional connect, primary owned calendar, agenda/day/month sederhana, create/edit/delete event biasa tanpa attendees; read recurring/all-day | Multi-calendar unified, recurring-series editor, guests, RSVP, Meet creation, push channels |
| Document Hub | Upload kecil via server, add URL, pilih file yang sudah app-visible lewat server, metadata search/tag/favorite, open in Google Drive | Native Picker seluruh Drive, OCR/full-text search, embedded private preview, large/resumable upload |
| Daily Log | Aktivitas/hasil/kendala/pembelajaran, tanggal, tautkan entitas, edit dan filter | Generator laporan otomatis/AI |
| Notes | Plain text, title, pin, area/project opsional | Rich blocks, arbitrary HTML, collaborative editor |
| Quick Links | HTTPS URL, title, area opsional, urutan | Fetch URL preview, crawler |
| Reflection & Recap | Satu refleksi per hari; recap deterministik dari log/tugas | AI summary, ranking pengguna, leaderboard |
| Personalization | Nama workspace, light/dark/system, 3 preset aksen aksesibel, focus mode, reduced motion system | Theme marketplace, custom CSS/font upload |
| Account & data | Logout/disconnect, status integrasi, export JSON/CSV, hapus data aplikasi/opsional trash DB | Permanent Drive deletion, deleting linked originals |
| PWA | Installability bila browser mendukung, static shell, offline message | Offline workspace, background sync, push notification |

Tidak masuk roadmap MVP: tim/role/assignment, Rust/Tauri/native desktop, Supabase workspace DB, subscriptions/billing, AI assistant, gamification kompleks. Fitur later tidak boleh memiliki tombol aktif palsu di navigasi.

## Tujuh fitur produktivitas yang dipertahankan

| ID | Fitur | Perilaku dan acceptance |
|---|---|---|
| F01 | Dynamic Greeting | 05:00–10:59 pagi, 11:00–14:59 siang, 15:00–17:59 sore, lainnya malam berdasarkan timezone workspace. Nama profil opsional; fallback sapaan netral; update saat hari/waktu berubah |
| F02 | Daily Focus | Maksimal tiga slot task berbeda per tanggal lokal, termasuk task yang sudah selesai. Urutan bisa diubah dengan keyboard. Task selesai tetap memakai slot sampai di-remove pengguna; tidak otomatis diganti. Fokus tanggal sebelumnya tidak otomatis dibawa |
| F03 | Progress Feedback | Completion memicu feedback visual singkat dan pengumuman aksesibel; reduced motion memakai perubahan statis. Bila commit gagal, UI rollback dan angka progress pulih |
| F04 | Personal Themes | Light/dark/system + preset aksen; persisten di Settings dan konsisten lintas perangkat. Semua preset lulus kontras, tidak tergantung branding |
| F05 | Focus Mode | Sembunyikan sidebar/widgets tambahan, tampilkan task/fokus; tombol keluar selalu tersedia dan Escape keluar bila tidak ada dialog; tidak memindah atau menghapus data |
| F06 | Daily Reflection | Satu record per hari: pencapaian, kendala, tindakan berikut. Bisa edit. Hari kosong tetap boleh direfleksikan, tanpa penilaian moral |
| F07 | Weekly Recap | Minggu menurut week_start dan timezone, rentang [awal, awal minggu berikutnya). Tampilkan tugas selesai saat ini dengan completed_at dalam rentang, log, refleksi, dan progress fokus. Tidak ada perbandingan sosial; empty state ramah |

## Information architecture

Sidebar: Overview, Tasks, Projects, Areas, Calendar, Documents, Daily Log, Notes, Quick Links, Review (Reflection + Weekly Recap). Bagian bawah: Settings, Account. Daily Focus tampil di Overview dan Focus Mode. Navigasi panjang dapat collapse; mobile memakai menu drawer, tidak 12 tab bawah.

Pencarian MVP per modul pada data yang sudah diambil server dengan batas yang jelas; bukan search seluruh Drive atau agenda sepanjang masa. Setting timezone memengaruhi tampilan/greeting/recap, tidak mengubah instant timestamp historis. Tanggal task/log merupakan tanggal lokal eksplisit, tidak digeser otomatis.

## User journeys

1. **Pengguna baru:** Sign in → minta drive.file untuk workspace → jelaskan apa yang dibuat → deteksi/pulihkan/provision → pilih timezone, week start dan nama → optional connect Calendar → Overview kosong dengan CTA task pertama. Penolakan drive.file menampilkan setup belum selesai; tidak berpura-pura workspace tersimpan. Penolakan Calendar tetap memungkinkan seluruh fitur internal.
2. **Mulai hari:** greeting → lihat agenda dan tugas jatuh tempo → pilih hingga tiga fokus → mulai Focus Mode → tandai selesai. Ada loading, pending save, sukses, conflict dan retry yang berbeda.
3. **Simpan hasil:** upload file sintetis atau tambahkan tautan → klasifikasi opsional → hubungkan ke proyek/log → open in Drive. Unlink hanya menghapus entri metadata.
4. **Tutup hari:** isi Daily Log → Daily Reflection → lihat Weekly Recap dari data yang sudah tersimpan. Tidak ada streak yang menghukum hari kosong.
5. **Akun bermasalah:** revoked scope/expired session → simpan teks editor di memori saat tab masih aktif → reconnect akun yang benar → validasi version sebelum retry. Draft tidak dijanjikan bertahan setelah tab ditutup.
6. **Pergi dari aplikasi:** export → pilih disconnect keep files atau delete app data → jelaskan nasib spreadsheet dan original Drive → reauth/confirm → operasi resumable → bukti akhir dan hapus sesi/cache.

## Perilaku domain

- Task tanpa area/proyek sah. Task yang memakai project harus konsisten dengan area project jika ada; perubahan area parent tidak diam-diam mengubah anak.
- Status task: todo, in_progress, done, cancelled. Priority: low, normal, high. completed_at hanya terisi saat done; reopen mengosongkannya. Subtask selesai tidak otomatis menyelesaikan parent.
- Archive project/area mempertahankan anak dan relasi; hilangkan dari default picker untuk create. Restore dimungkinkan. Hapus permanen parent dengan relasi ditolak; tawarkan archive atau unlink eksplisit.
- Kalender tidak otomatis dibuat dari due_date task. Link task-event opsional, event tetap authoritative di Google; menghapus task tidak menghapus event.
- Penghitungan progress proyek = task done / task noncancelled yang tidak deleted. Jika denominator 0, tampilkan “Belum ada tugas”, bukan 100%.
- Weekly Recap menghitung kondisi saat ini, bukan audit immutable; task reopened tidak dihitung selesai. Label rentang tanggal dan “terakhir diperbarui” harus terlihat.
- DailyFocus uniqueness (date, task_id), maksimal tiga record nondeleted termasuk yang sudah selesai; untuk memilih task baru setelah tiga slot terisi pengguna menghapus satu slot terlebih dahulu. “Tiga fokus” adalah slot pilihan, tidak dihitung ulang dari status.

## Acceptance produk minimum

| ID | Gate observable |
|---|---|
| A01 | Dua akun dan dua browser tidak pernah melihat data/cache/file/account label satu sama lain |
| A02 | Dua signup request bersamaan + reload di tengah setup menemukan workspace yang sama; ambiguous create tidak auto-retry |
| A03 | Rename/move folder atau spreadsheet tidak memutus koneksi ID; missing/trashed/403 dibedakan tanpa auto-create pengganti |
| A04 | CRUD core, tiga fokus dan pengaturan persisten setelah refresh dan akses perangkat kedua |
| A05 | Change event di Google tampak setelah refresh eksplisit; app create/edit/delete event nyata dengan ETag conflict handling |
| A06 | Upload tersimpan di Drive akun aktif; unlink metadata mempertahankan sumber; tidak ada izin public sharing otomatis |
| A07 | F01–F07 dapat didemokan dengan data sintetis, termasuk empty/reduced motion/error |
| A08 | Export terbaca ulang; deletion/keep-files dan optional trash DB benar-benar diverifikasi dengan akun uji |
| A09 | 360/768/1440 px, keyboard, zoom 200%, kontras AA, reduced motion dan native scroll lolos |
| A10 | Retry/429, lost response, concurrency conflict dan revoked grant tidak menggandakan atau menghilangkan data diam-diam |

## Batas awal dan sasaran kualitas

Batas produk sementara untuk beta, bukan batas Google: maksimal 5.000 task, 500 project, 100 area, 1.000 notes, 2.000 logs, 1.000 document entries, 5.000 subtasks per workspace; 10.000 karakter note, 2.000 deskripsi umum, 200 judul. Jika melampaui batas, tolak create dengan pesan ekspor/arsip, jangan truncate diam-diam. Spike harus mengukur overhead dan menyesuaikan batas sebelum beta.

Upload MVP maksimal 3 MiB, PDF/PNG/JPEG/TXT, validasi MIME/signature. Batas konservatif ini keputusan produk agar jalur server dapat diuji; ukuran besar later. UI menyebut batas sebelum upload.

Target uji: 5 akun aktif/10 sesi, fixture 1.000 task/100 project/200 notes/200 docs, tidak ada request per row. Client interaction cached <100 ms; API read warm p95 ≤2,5 s dan write confirmed p95 ≤4 s pada region/network uji yang dicatat; cold start diukur terpisah. Jika gagal, laporkan pengukuran dan perbaikan, jangan mengklaim Sheets berskala tanpa batas. Gunakan [TEST_PLAN](TEST_PLAN.md) untuk bukti lengkap.

D54 (4 Desember2026) memperbarui Notes MVP: format teks sederhana dengan toolbar dan pratinjau aman diizinkan pengguna (tebal/miring/coret/judul/poin/nomor/checklist/kutipan/kode). Isi tetap teks <=10.000 karakter, bukan HTML/block editor. Dokumen dan Catatan mempunyai list/card serta ukuran kartu Kecil/Sedang/Besar; pilihan sementara per-tab/account mengikuti D53.

D55 (4Desember2026) replaces D54 preview flow: directly formatted single Notes editor, Enter list continuation/empty-item exit, editable checklist, clear format and undo/redo. Versioned safe document JSON stays in existing10k Notes.content string, legacy text readable, no arbitrary HTML/media/cloud collaboration. Collection controls stay aligned inside filter panels with44px controls and responsive wrapping.
