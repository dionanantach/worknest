# 04 — Calendar, Drive & Document Hub

Terapkan prompt00/AGENTS. Prasyarat G03 PASS. Baca PRD scope, ARCHITECTURE Calendar/Drive/sagas, SECURITY scope matrix dan TEST_PLAN T25–T34. Verifikasi kembali metode/scope dari SOURCES sebelum menggunakan library. Tidak browser Google token, tidak native Picker.

## Calendar

1. Connect optional memakai incremental consent `https://www.googleapis.com/auth/calendar.events.owned`; primary owned calendar saja. Menolak Calendar tidak menghalangi modul internal. Grant tidak boleh diasumsikan hanya dari toggle Settings.
2. Bounded agenda/day/month: `events.list`, primary, max42-day window, pagination lengkap, recurring instances/all-day terbaca; timeMin/timeMax sesuai timezone. Refresh eksplisit/focus debounced dan last-updated label, bukan janji realtime.
3. Create/edit/delete hanya ordinary non-recurring event tanpa attendees. Read-only/unsupported event mempunyai “Buka di Google Calendar”. Jangan mengirim undangan/Meet/series change tersembunyi.
4. Calendar sumber kebenaran. Update/delete ETag/If-Match; 412 tampilkan conflict dan refetch. Create ID stabil UUID encode base32hex dan marker operasi, journal/reconcile saat response hilang. Task due date tidak otomatis event.
5. Event committed/link failed → retry link saja. Jangan kompensasi dengan delete event pengguna. Event link tidak authoritative copy di Sheets.

## Drive/Document Hub

1. Upload server ke folder app-created dengan user token, max3MiB PDF/PNG/JPEG/TXT, MIME/signature/size validation dan safe name. Tidak public share, tidak inline private preview.
2. Documents metadata CRUD/filter/search/tags/favorite, optional area/project, recent files. Server selection dibatasi app-visible files yang sudah diotorisasi.
3. Add HTTPS URL untuk existing file/folder: link-only sah. URL bukan grant drive.file; jangan menyatakan dapat browse/read seluruh Drive. Open di Google Drive di browser memakai izin Google pengguna.
4. Unlink hanya metadata. App upload commit tetapi Sheets gagal → journal/file marker + resume link, tidak duplicate upload. File inaccessible/missing diberi status dan CTA jelas tanpa auto-delete.
5. Native web Picker, large upload, full-text/OCR, private embedded preview dan multi-calendar later; tidak ditambahkan diam-diam.

## Gate G04

- Live development Google test membuktikan event dibuat dari app tampak di Calendar dan external change tampak setelah refresh; edit/delete supported event+412 berjalan aman.
- All-day end-exclusive/timezone/DST/pagination/read-only scenarios benar; connect denied/revoked tidak merusak core.
- File sintetis benar tersimpan di Drive user aktif, metadata persistence, allowed/rejected file tests dan lost-response saga lulus.
- Unlink entry dan delete internal parent mempertahankan original Drive/event; tidak sharing permission yang tak diminta.
- T25–T34 PASS, tidak broad OAuth scopes atau token endpoint browser. Rekam evidence redacted dari API/Drive/Calendar yang benar-benar diuji; credential unavailable = BLOCKED.

Output `docs/phase-reports/04.md` plus changes/tests. Jangan incremental sync/push channels, auto-deploy/push atau lanjut05.
