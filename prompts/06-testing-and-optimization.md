# 06 — Export, deletion, security & optimization

Terapkan prompt00/AGENTS. Prasyarat G05 PASS. Baca seluruh SECURITY, TEST_PLAN, FEASIBILITY_SPIKE residual risks, PRD budgets dan schema lifecycle. Ini fase implementasi kebutuhan P0 yang tersisa dan hardening, bukan izin memperluas fitur.

## Selesaikan kebutuhan data lifecycle

1. Implement export download JSON+CSV+manifest/README sesuai SECURITY. Snapshot melalui barrier coordinator; private no-store, tanpa token/server metadata rahasia, tanpa otomatis mengambil semua binary asli/agenda Google. Validasi counts/schema/CSV formula safety secara offline.
2. Logout current/all, disconnect Google keep files, delete app data keep Drive files default, optional trash tepat DB app-created. Reauth + explicit impact confirmation, operasi freeze/drain/journal/resume. Jangan delete original/upload/Calendar atau recursive folder.
3. Verifikasi after-state sungguhan pada akun uji. Lost permission/partial revoke/cleanup error ditampilkan jujur, langkah manual jelas. Jangan menyatakan Drive sudah terhapus jika token telah revoked sebelum cleanup. Hormati Google revision/history dan user-managed data boundaries dalam copy UI.

## Jalankan dan perbaiki

- Semua P0 T01–T53 yang relevan hingga06: auth/session/revoke/key rotation, IDOR cross-account, CSRF/CORS, injection/SSRF, file validation, cache/PWA isolation sementara, concurrency/stale executor/unknown commit, export/delete/retention.
- Fault injection Google401/403/404/412/429/5xx/offline, lost response dan control outage. Retry bounded+jitter hanya operasi yang aman; unknown mutation bukan retry generic.
- Secret scan/dependency audit dan safe logging. Tidak raw Google error, token/private content di log atau evidence.
- Ukur perf5akun/10sesi fixture1.000task, cold/warm terpisah, sample size, p95, bytes/calls/queue wait. CachedUI<100ms, warm read≤2,5s/write confirmed≤4s target, request budget sesuai spike. Hindari per-row requests; batch/lazy/cache terpartisi.
- A11y/visual regression untuk fungsi nyata: keyboard/screen-reader smoke, zoom200%, 360/768/1440, dense Noto400, light/dark/presets/reduced motion.

## Gate G06

Seluruh test P0 sampai06 PASS dengan actual evidence; tidak Critical/High unresolved; no data loss/duplicate effect/leak; export validated; delete/disconnect/original preservation terbukti; budgets terukur dan perbaikan selesai bila gagal. Tes yang belum dapat dijalankan diberi BLOCKED dan G06 tidak dipalsukan PASS. Later-only test bukan alasan mengimplementasikan fitur later sekarang.

Vercel actual multi-instance/host checks belum dijalankan tanpa izin deployment. Pisahkan blocker ini dari hasil lokal; tidak menyatakan production-ready. Jangan auto-deploy untuk menghilangkan blocker.

Output `docs/test-results.md`, `docs/performance-results.md`, `docs/security-review.md`, issue/risk list dan `docs/phase-reports/06.md`, dengan bukti redacted dan test commands/results. Tidak menambah provider berbayar, push, deploy atau lanjut07 otomatis.
