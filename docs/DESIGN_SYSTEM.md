# Design System

Baseline v1.0. Arah produk: tenang, ringan, jelas dan personal. Font Noto Sans Light adalah preferensi pengguna; keterbacaan menentukan kapan memakai Regular.

## Membaca referensi

![Worklyze — struktur sidebar dan informasi](../references/worklyze.png)

![Folkd — komposisi modular dan neutral canvas](../references/folkd.png)

Worklyze memberi sidebar stabil, search jelas, table row mudah dipindai, panel agenda dan aksen oranye. Folkd memberi ruang netral, kartu modular, pill status, radius lembut dan kepadatan yang terkontrol. Adaptasikan untuk tugas, agenda, dokumen dan refleksi. Jangan mewarisi payroll, recruitment, user-team switcher, HR KPI, avatar orang dalam screenshot atau kartu AI Insight.

Guideline asli memakai Noto Sans Light, Motion pada card/hover, dan menyebut Lenis. Keputusan terbaru memperjelas native scroll default dan Lenis selektif. Aturan tasteskill untuk marketing tidak berlaku untuk dashboard; kartu, divider dan sidebar boleh dipakai bila memperjelas pekerjaan. Tidak perlu memaksakan hero, headline marketing atau layout acak.

## Typography

| Peran | Ukuran / line height | Weight |
|---|---|---|
| Page heading | 28/36 desktop; 24/32 mobile | 400, 500 hanya bila perlu |
| Section / card heading | 18/26 | 400 |
| Body lapang / greeting subtitle | 16/26 | 300 bila terbaca pada perangkat target |
| Dense body / table / form | 14/22; input mobile 16/24 | 400 |
| Metadata | 12/18 minimum | 400 |
| Stat utama | 28/34, tabular numerals | 400 |
| Button / error / status | 14/20 | 400; emphasis 500 terbatas |

Font family Noto Sans, system-ui, sans-serif. Gunakan width normal 100; jangan memakai condensed hanya agar tabel muat. 600 terbatas untuk penekanan yang terbukti perlu, jangan jadikan semua heading bold. Weight 300 tidak digunakan untuk error, label kritis, tabel padat, placeholder berkontras rendah, atau font 12px. Uji pada layar mobile dan Windows; bila terlalu tipis, naikkan ke 400. Self-host font lokal yang diperlukan beserta OFL; subset seperlunya setelah memastikan glyph Indonesia dan numerals lengkap. Hindari mengunduh font dari pihak ketiga setiap page load.

## Token warna awal (bukan brand final)

Seluruh token CSS semantic dihubungkan ke Tailwind; jangan hardcode hex per komponen. Accent visual terinspirasi screenshot, bukan klaim warna resmi Worklyze/Folkd.

| Token | Light | Dark | Pemakaian |
|---|---|---|---|
| --canvas | #F4F5F6 | #14181C | Latar aplikasi |
| --surface | #FFFFFF | #1D2329 | Panel/form |
| --surface-muted | #EEF0F2 | #252D35 | Header tabel/hover |
| --text | #1D242A | #F1F4F6 | Teks utama |
| --text-muted | #56616D | #B9C3CD | Teks sekunder |
| --border | #D6DCE1 | #3D4852 | Divider dekoratif |
| --control-border | #7B8792 | #81909F | Batas kontrol fungsional |
| --accent | #B94714 | #FFB084 | Tombol/link utama |
| --on-accent | #FFFFFF | #22140B | Teks pada accent |
| --accent-subtle | #FFF0E8 | #38271D | Selected background |
| --success | #146B4A | #72DBB1 | Status berhasil |
| --warning | #855700 | #F5CF71 | Peringatan |
| --danger | #B32638 | #FF9AA8 | Error/destructive |
| --focus | #205FD1 | #9DBEFF | Focus ring |

Tiga preset personal MVP: terracotta (tabel), forest (#236B50 light / #81D8B2 dark), blue (#245FB2 light / #9EBFFF dark). Gunakan on-accent putih pada light dan gelap pada dark; ukur semua pasangan saat implementasi. Teks biasa minimal 4,5:1, teks besar 3:1, kontrol/fokus 3:1. Border dekoratif bukan satu-satunya petunjuk input. Status selalu label + ikon opsional, tidak hanya warna. Invalid token tidak bisa disimpan sebagai custom theme MVP.

## Layout dan spacing

Spacing scale 4, 8, 12, 16, 24, 32, 48 px. Radius input/button 10, card 16, shell 24 desktop; pill 999 hanya badge/tab. Shadow lembut satu tingkat (contoh 0 2px 8px hitam 5% light); border menjaga hierarki, hindari card-in-card berlapis tanpa fungsi.

- ≥1280 px: sidebar 240 px, header 72 px, main padding 24, grid 12 kolom/gap 24. Overview: focus/task 8 kolom, agenda 4; dokumen/log di bawah. Konten maksimal 1600 px agar baris tetap terbaca.
- 768–1279 px: sidebar collapse ke 72 px atau drawer, grid 6 kolom, overview dua kolom bila muat, padding 20.
- <768 px: satu kolom, padding 16, sticky header 56; menu drawer, quick add mudah dijangkau. Semua fungsi dapat diakses tanpa hover.
- Tidak ada horizontal overflow halaman pada 360 px. Tabel kompleks boleh scroll internal dengan label/focus; Tasks default menjadi list card di mobile.
- Target interaksi minimum 44×44 px; task row min 48, input/button 44. Banyak white space tidak boleh menyembunyikan pekerjaan utama di bawah fold.

## Komponen dan state wajib

| Komponen | Kontrak |
|---|---|
| App shell | Skip link, current route jelas, drawer focus trap/restore, account label aman |
| Button/IconButton | Label aksesibel, disabled/loading berbeda, fokus terlihat, spinner tidak mengubah lebar |
| Input/Textarea/Select | Label nyata, hint/error terhubung, required dijelaskan, counter batas teks |
| Task row | Checkbox/status, title, date, priority dan menu; klik checkbox tidak membuka detail |
| Daily Focus | Tiga slot max, add/remove/reorder dengan tombol keyboard, completed tetap terlihat |
| Modal/Sheet | Heading, close accessible, Escape, trap/return focus, destructive confirm spesifik |
| Calendar cell/event | Nama/waktu lengkap accessible, agenda list alternatif, today bukan hanya warna |
| Document entry | Nama, jenis, tag, favorite, source dan “Buka di Drive”; unlink berbeda dari delete |
| Toast / inline error | aria-live polite untuk sukses, critical error dekat field; jangan toast saja untuk data loss |
| Loading / empty | Skeleton seperlunya, layout stabil; empty state menyarankan satu tindakan |
| Save indicator | “Menyimpan…”, “Tersimpan”, “Memeriksa hasil…”, “Belum tersimpan” dibedakan |
| Conflict | Tampilkan latest vs draft, pilihan muat ulang atau terapkan perubahan setelah validasi |

Semua halaman mempunyai loading, empty, populated, failed, permission denied dan offline state yang relevan. Dialog tidak boleh tertutup saat mutation ambiguous seolah-olah sukses. User dapat menyalin draft manual ketika perlu.

## Motion dan scrolling

Motion entrance card 140–200 ms opacity + translate Y maksimal 6 px, hover 100–140 ms perubahan warna/elevasi, completion 150–200 ms. Entrance hanya saat pertama tampil, bukan setiap refetch. Tidak ada confetti berulang, animasi angka tak berujung, atau layout jump yang mengganggu membaca.

`prefers-reduced-motion: reduce` mematikan transform entrance, spring, parallax dan smooth scroll; tampilkan feedback statis. Perubahan status tetap diumumkan dengan screen reader. Focus Mode tidak memaksa animasi atau fullscreen browser.

Native scroll wajib untuk app shell, table, form, modal, calendar dan mobile. Lenis hanya calon untuk halaman informasi nonkritis later, harus opt-in dan dibuang bila keyboard, anchor, find, history restoration atau reduced motion rusak. Tidak memasang Lenis global sekadar memenuhi daftar teknologi.

## Branding terpusat

Pisahkan product brand (name, shortName, tagline, description, logo/favicon, accent default, domain metadata, PWA icons) dari Settings pengguna (workspace label, preset, appearance, timezone). Identitas penyimpanan menggunakan namespace stabil `personal-workspace` + workspace UUID; mengganti nama tidak membuat file/database baru. Brand config memengaruhi login/header/title/manifest/icon, bukan mengubah ID Google OAuth atau subject.

## Penyempurnaan UI — 2 Desember 2026

Permintaan owner: persentase pada kartu dibuat normal di kanan bar progres. Gunakan satu baris, angka 12px/400 dengan tabular numerals dan warna metadata, tanpa angka besar terpisah. Jumlah tugas selesai berada di bawah. Proyek tanpa tugas tetap menampilkan bar 0% dan “Belum ada tugas”; denominator tetap task noncancelled dan nondeleted. Komponen yang sama digunakan pada workspace dan demo.

Nomor versi internal tidak ditampilkan pada baris tugas. Label status, prioritas dan pilihan tema memakai bahasa yang mudah dibaca, dengan nilai data tetap sama. Hindari placeholder deskripsi berulang untuk kartu tanpa deskripsi; hasil pencarian kosong mempunyai penjelasan.

Aksi dokumen dikelompokkan sebagai ikon berlabel aksesibel dengan target 44px. Upload tersedia di atas daftar dan membuka dialog, sehingga tidak terkubur di bawah daftar panjang. Pemulihan metadata upload yang gagal tetap terlihat tanpa mengunggah ulang. Pemilih fokus menyediakan pencarian dan maksimal 100 hasil per pencarian. Indikator Next development disembunyikan dari permukaan aplikasi melalui konfigurasi resminya.

Daftar judul tugas pada recap memakai disclosure native yang tertutup saat awal. Angka ringkasan dan waktu pembaruan tetap terlihat tanpa harus melewati ratusan judul; seluruh judul masih dapat dibuka dengan keyboard.

## QA visual G01/G05/G07

Simpan screenshot sintetis 360, 768, 1440 px, light/dark, satu tabel dense, form error, dialog conflict, overview kosong/berisi, reduced motion. Bandingkan struktur dengan dua referensi, bukan kesamaan pixel. Periksa clipping, overlap, fokus, 200% zoom, Noto 300 terbaca dan metadata 400. Rekam pengukuran kontras tiap preset; jangan hanya menulis “WCAG compliant”.


## Agenda dan kalender bulanan — 2 Desember 2026

Agenda Overview memakai kartu kecil di dalam panel, default3item dengan disclosure lebih banyak/sedikit. Daftar Calendar default5item; deskripsi panjang dibatasi3baris dengan disclosure tersendiri. Preview memuat detail penuh tanpa request tambahan. Tautan HTTPS terdeteksi ditampilkan sebagai link+copy; protokol executable dan URL dengan credential tidak dijadikan link. Copy mengumumkan hasil aktual atau fallback manual.

Month memakai heading bulan20px/500, label hari500, angka tanggal16px/500, today berlabel aria-current dan aksen, akhir pekan surface-muted, tanggal luar bulan muted. Event chips dua per tanggal dan count sisanya, semuanya keyboard button yang membuka preview atau daftar hari. Mobile memakai native horizontal scroll internal min700px agar event tetap mempunyai target44px dan halaman tidak overflow. Tidak memberi warna yang menyiratkan kategori tanpa data sumber.


## Overview dan Quick Links — pembaruan 2 Desember 2026

Agenda Overview kini native scroll max340px, berlabel region dan focusable; semua event dalam snapshot bisa dicapai tanpa memperpanjang panel. Ini menggantikan default3/disclosure Overview sebelumnya. Dokumen terbaru memakai anchor-card berisi ikon, judul, jenis sumber dan ikon buka; seluruh kartu klik membuka sumber di tab baru. Quick Links memakai kartu dengan aksen atas, badge kategori dan hostname; kategori merupakan Area workspace yang bisa difilter (semua/tanpa kategori/Area tertentu). Calendar mempunyai tombol Hari ini yang mengikuti timezone workspace. Tasks mengikuti pola selection-actions existing, dengan label batas pilihan sesuai100hasil tampilan.


## Board dan jadwal — 2 Desember 2026

Focus Mode header memakai icon-button44px dengan title/aria-label dan aria-pressed. Dialog menutup hanya saat pointer mulai dan selesai di luar panel; Escape/focus trap/focus return tetap, dan konfirmasi batch aktif sementara tidak dismissible. Board Tasks memiliki empat kolom status dengan label/count dan dot semantik, kartu tugas, native horizontal scrolling dan scroll vertikal per kolom. Native select menyediakan alternatif drag untuk keyboard/mobile. Status tetap di tempat asal sampai commit diketahui; pending menonaktifkan perubahan.

Calendar default Minggu, pilihan Hari/Agenda/Bulan tetap. Jadwal memakai sticky hari/jam,24jam48px/jam, baris all-day tersendiri, event berwarna aksen dengan judul/waktu dan preview klik. Overlap mendapat lajur sendiri dengan target minimal44px; tanggal mengikuti timezone serta week-start workspace. Panel mini month informasional dilengkapi date input nyata dan agenda terpilih dengan native bounded scroll. Mobile scroll hanya di dalam jadwal/board; panel agenda berada di bawah. Warna tidak mengarang kategori/peserta. Light/dark menggunakan token existing.


## D22 — Overview dan folder berwarna, Calendar Minggu berupa agenda

Overview: greeting, ringkasan prioritas, tiga kartu metrik mint/peach/lilac yang dihitung dari snapshot, lalu kolom fokus/prioritas dan agenda/dokumen. Native agenda scroll340px dan kartu dokumen dipertahankan. Ikon dekoratif tidak menyiratkan chart/time series. Heading500, dense body400, warna foreground/background light/dark berpasangan dan diperiksa axe. Kolom independen menghindari panel kosong yang memanjang mengikuti tetangga.

Documents menampilkan kartu folder pastel, breadcrumb, pencarian lokal folder dan daftar file dengan metadata yang benar-benar tersedia; tidak menampilkan kuota/jumlah total Drive fiktif. Upload memakai file input native dengan dashed container dan busy state nyata, tanpa persentase rekaan. Disclosure menjelaskan batas izin dan link ke Drive.

Calendar masuk langsung Hari; Minggu memakai strip7tanggal, selected rose, count agenda dan kartu dikelompokkan Sepanjang hari/Pagi/Siang & sore/Malam. Preview existing membuka detail/tautan. Day timeline mendapat lima aksen stabil berdasarkan event ID, bukan kategori yang dikarang. Tanggal acuan hanya dihilangkan secara visual: input tetap bernama aksesibel Tanggal Calendar. Hari ini berada tepat sebelum Agenda. Mobile memakai lima tombol kompak pada satu row, strip tanggal native scroll dan bounded agenda. Light/dark,360/768/1440 diperiksa.


## D23 — panel Overview sejajar dan Notes seperti kartu memo

Menggantikan kolom independen D22: dua kolom sama lebar dengan shared row tracks400px/440px, gap20px. Fokus dan Agenda sama atas/bawah; To-do dan Dokumen sama atas/bawah. Agenda, fokus panjang, daftar pekerjaan dan dokumen memakai scroll internal; <=900px menjadi satu kolom auto-height dengan scroll bounded. Tombol Tambah berada di heading, tidak floating di atas isi. Focus Mode tetap Fokus+To-do tanpa panel samping.

Notes memakai kartu340px, radius22px, palette pastel existing mint/peach/lilac/sky/rose dalam light/dark. Title20px/500 max3baris, excerpt13px max3baris, tanggal workspace dan actions44px. Pin di atas, edit/delete di footer; warna hashID stabil dan tidak mengarang kategori. Isi tetap plain text; judul membuka editor penuh. Search/filter/selection dipisahkan dari grid; deleted title tidak mengklaim bisa diedit, restore jelas.

To-do mempunyai quick-add bernama aksesibel, filter aktif/selesai/count aktual, disclosure setiap tugas untuk deskripsi/rincian, checkbox subtugas, serta edit penuh. Teks/status dan draft mengikuti commit, tanpa centang sukses atau clear draft sebelum known result. Keyboard/native scroll dan labels dipertahankan.


## D24 — file manager Documents dan mini Calendar interaktif

Dokumen tersimpan memakai kartu file dengan preview ikon sesuai sumber/MIME, favorite top-right, nama sumber link minimal44px, tag/tanggal/status akses, edit/attachment/check/delete actions44px. Toggle daftar tetap tersedia. Dua belas entri per halaman, bounded internal scroll, pagination dan selection halaman mencegah daftar ratusan kartu memanjangkan halaman. Deleted metadata hanya menawarkan restore. Tidak menampilkan filesize/quota/thumbnail palsu. Folder cards auto-fit memenuhi panel, title min42px dan CTA di bawah agar sejajar meskipun nama berbeda panjang; breadcrumb, deskripsi dan upload-folder CTA sama left edge.

Mini month42tanggal sekarang tombol native dengan aria-label full date, aria-pressed selected dan aria-current today. Side panel354px memastikan grid7kolom target44px; tablet601–800side satu kolom agar target tidak menyempit. Mobile tetap native date input di toolbar. Tidak mengubah default Hari atau kemampuan preview event.


## D25 — notifications anchored dan header tetap

Header sticky top0 dengan surface opaque, border/shadow ringan dan layer40; Dialog/popover memakai native top layer. Notifikasi berbentuk panel max520px tepat di bawah bell, viewport width-24px dan dynamic height mengikuti header/resize/scroll. Heading/unread, mark-all, filter tabs, list scroll480px, icon per actual source, deadline/date yang nyata, actions via details menu. Native light-dismiss/Escape, accessible labels/pressed filter/expanded bell. Action menu memberi ruang pada row agar tidak terpotong scroll. Light/dark memakai tokens existing. Tidak avatars/relative times/sistem-success fiktif. Footer menjelaskan read/snooze direset saat refresh.

Drive scope controls memisahkan Folder aplikasi dan Seluruh Drive; latter disabled sampai actual grant. Consent button menunggu status selesai loading. File native editor CTA hanya capabilities+Google editor type; viewer untuk lainnya, Account CTA untuk database. Full browse100metadata/page dengan Next/Previous; pencarian lokal halaman diberi keterangan. Hak native editor memakai akun Google yang sama.


D26: Mobile<=767 uses fixed safe-area bottom dock (Home/Tasks/Documents/Calendar/Menu/Add),44px controls and content bottom padding. Header keeps notification/theme/account, More holds Focus/Refresh. Documents selection checkbox sits directly on each card; active selection outline and select-all toolbar replace duplicate checkbox list. Loading uses reduced-motion-aware skeleton matching the selected appearance; custom greeting name optional in Settings. Labeled filter controls align at bottom and icon/text actions use centered flex.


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


## D33 — login illustration, identity and Calendar deadlines

Owner confirmed deadline tasks automatically shown locally; explicit scheduling creates Google event. Implemented responsive kit WebP illustration on login and connection/switch, local assets only and HTML copy; eager/high fetch priority, no deprecated Image priority preload. Auth identity reads only profile_email server-side and renders current-account label; no token/credential object into browser. Screenshot identity masked. Softer swatch curvature uses20px/15px rounded/squircle fallback, palette/font unchanged.

Local task deadline projection supports day/week/month/agenda without requiring Google grant/enabled, excludes done/cancelled/deleted/undated and follows changed due date immediately. Marked Tenggat vs independent Google event. Preview opens task editor or existing Google scheduling editor prefilled all-day date/title/description/task reference; changing to timed remains explicit. No Google POST until confirmed Save. Existing Calendar version/journal/idempotency/partial recovery reused; linked task preview prevents accidental new scheduling, partial-link state disables scheduling until recovery. Finishing task removes local deadline but preserves Google event. Weekly server query corrected1→7civil days; unit matches local/server windows across DST/year and Sunday/Monday. Sticky all-day row and full-height label keep deadlines visible during hour scrolling; scroll anchor accounts for row height.

Validation:62/62spikePASS including projection/window/DST/exclusive-end tests and existing safety tests. Existing demo6/6PASS23.8s. login-task-calendar-verify48workspace viewport/theme cases +8connection cases axe0/nooverflow/runtime0,16accent contrast cases; actual UI task-create→deadline with Google disabled→grant fixture→explicit event-save POST with correct task version/all-day end-exclusive date→relation retained/no duplicate create→complete task removes deadline/keeps event, all4calendar views PASS. Sticky row/label geometry PASS. Images loaded and mobile source/cropping checked; current account visible, masked in evidence. Google scheduling network is synthetic validated fixture, not a new live Google event;0Google writes. Initial fixture failure from compact-month disclosure and restoring enabled flag without refreshing snapshot corrected in test; tablet action layout fixed with equal columns.

Desktop connection illustration, mobile login, Settings swatches and mobile Calendar screenshots inspected. Evidence login-task-calendar-ui.json/ui-run.txt/spike.txt/build.txt/demo.txt. Typecheck/lint/build/originals/boundaries PASS. No schema/provider/scopes/dependency changes, no private browser persistence, no deploy or live data migration.


D34 Projects inherits Areas card geometry/pastels/status/actions, with real progress+right-hand percentage and due date. Quick-add uses2×2 icon tiles with short descriptions, semantic native dialog. Drive controls separate source-account picker/add/remove from workspace login; switching source aborts stale listing and clears folder navigation. No logout affordance in Drive.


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


## Footer workspace — D50, 3 Desember 2026

Footer live berada di dasar container dengan gutter/max-width konten yang sama. Halaman pendek mengisi viewport; halaman panjang tetap native scroll tanpa footer menimpa konten. Desktop menyisakan20px bawah; mobile teks bertumpuk dan clearance100px + safe-area untuk bottom navigation.


## Skeleton Hari Ini — D51, 3 Desember 2026

Loading overview tidak dibungkus panel tambahan dan tidak mengulang page heading yang sudah terlihat. Gunakan shared today-dashboard/overview-compact-summary/today-columns/panel sehingga gutter, radius, empat KPI desktop (2x2 mobile), grid3:2 dan urutan mobile mengikuti layout akhir. Placeholder noninteraktif, aria-hidden dalam satu status berlabel, animasi pulse nonaktif pada reduced-motion. Tinggi baris bersifat perkiraan; optional Documents tidak digambar sebelum keberadaannya diketahui.


## Loading seluruh menu — D52, 3 Desember 2026

Loading utama harus memilih WorkspaceView, bukan satu varian cards untuk semua menu. Tugas: toolbar/filter, board4kolom dengan internal scroll atau daftar sesuai preferensi tersimpan. Proyek/Area: filter dan area-grid/project-grid; Catatan: heading/filter/selection dan notes-card-grid dengan tinggi/radius existing. Log harian/Tautan: filter dan collection-grid. Dokumen: Drive folder grid+file rows, kemudian document-card-grid; loading folder lokal mengikuti grid/list aktif tanpa duplikasi toolbar. Kalender: toolbar, timeline Hari dan panel mini month/agenda sesuai default aktual. Review: toolbar,4metric dan review-dashboard-grid; Pengaturan: tabs,13avatar placeholders mengikuti config, settings-row; Akun: pengelolaan data dan account sections. Default subview halaman digunakan sebelum data/pilihan tersedia; tidak membuat preferensi lokal baru.

Seluruh placeholder noninteraktif dan tersembunyi dari accessibility tree di dalam satu role=status berlabel/aria-busy. Pulse hanya pada dekorasi, dimatikan oleh prefers-reduced-motion. Gutter/max-width, radius dan responsive grid memakai class komponen existing. Jumlah/tinggi isi tetap perkiraan; tidak mengklaim zero CLS atau menggambarkan jumlah data akun sebenarnya.


## Navigasi Back/Forward — D53

Browser Back/Forward memulihkan posisi menu serta state navigasi lokal dalam tab: folder/breadcrumb, sumber Drive, cursor/halaman, tab detail, filter/pencarian, Kalender date/view dan scroll halaman. Satu klik dengan beberapa state changes adalah satu langkah. Mengetik pencarian/draft mengganti snapshot saat ini, bukan satu entry perhuruf. Navigasi tidak menulis data domain; Back pada editor dapat menyembunyikannya dan Forward mengembalikan draft selama konteks memori tersedia. Konfirmasi tutup/buang draft yang sudah ada tetap berlaku. Setelah reload penuh, account switch/logout atau eviction, detail privat fallback aman; URL hanya mempertahankan menu.

## D54 — Koleksi dan tipografi catatan

Gunakan segmented icon list/card berlabel, aria-pressed dan select Ukuran kartu Kecil/Sedang/Besar (target44px). Ukuran mengubah lebar minimum kolom210/280/360px, tinggi Notes220/280/340px, pratinjau Document Hub100/140/180px; kolom dibatasi ruang viewport. List Notes memakai judul/preview ringkas dengan metadata/tindakan tersendiri, menjadi vertikal pada ponsel. Folder pastel existing dipertahankan; file kartu memakai permukaan netral dan ikon jenis, nama, metadata, link serta menu existing.

Toolbar catatan ringkas tepat di atas isi: tebal, miring, coret, judul, poin, nomor, checklist, kutipan, kode, Tulis/Pratinjau. Semua format melalui tombol keyboard berlabel; Ctrl/Cmd+B/I memformat seleksi. Teks sumber tetap terlihat saat menulis dan pratinjau menampilkan hasil. Noto Sans400 untuk isi, bold700 khusus penekanan pengguna, warna semantic existing. Tidak ada HTML executable atau media fetch. Batas10.000 karakter termasuk markup; counter dan status batas tersedia. Catatan historis plaintext tetap aman. Preferensi tampilan sementara mengikuti D53, bukan penyimpanan lintas perangkat.

D55 supersedes D54 Tulis/Pratinjau: one directly formatted editing surface, selection-aware toolbar, underline/clear-format/undo/redo added. List Enter continues, empty item Enter exits, Shift+Enter inserts a line in the current item. Active toolbar has semantic accent plus aria-pressed. Editor role textbox/multiline/label, keyboard reachable and visible neutral focus, checklist44px hit target. Paste text-only. Toolbar wraps at narrow sizes, no separate preview workflow.

Collection controls remain within panel gutters; grouped layout+size wraps as one bounded unit where possible. Document search/status/type/favorite/layout/size control height44px; wrapper search input42px inside2px border, layout buttons44px without extra wrapper padding. Notes collection controls join filter panel at bottom alignment with input fields. No fixed widths wider than available parent, no horizontal page overflow.

D56 replaces size select with a native horizontal slider176×44px: decorative small/large squares at the ends, three stops map to small/medium/large, accessible label/value text and native keyboard behavior. Shared collection controls remain44px high; no stacked size label. Notes skeleton uses the same productivity-panel > panel hierarchy, labeled-filter flex layout, selection-row spacing and Notes grid/list/card-size classes as loaded UI. Heading wraps on mobile and selection placeholder45px matches actual summary row. Placeholder controls are visual blocks only, aria-hidden under loading status; count is illustrative, not user data.
