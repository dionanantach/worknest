# Review keamanan lokal fase06

1 Desember2026. Review implementer dan automated/manual test sintetis, bukan audit pihak ketiga atau klaim production-ready. Gate final fase06 berada di phase report.

## Batas data dan akses

Sheets per issuer+subject tetap DB produktivitas. Neon hanya ciphertext credentials, hash sesi, pointer dan metadata koordinasi/retensi. OAuth code exchange/nonce/state/PKCE/OIDC verification di server; token tidak diserialisasi ke browser. Cookie session random256bit, Secure/HttpOnly/Lax; receipt acak hanya hasil lifecycle dan CSRF receipt. Tidak wildcard CORS/credentials, arbitrary provider URL atau URL fetch dari user. Calendar primary optional, development membaca hanya event bertanda aplikasi.

## Temuan yang diperbaiki

- Stale concurrent closure dapat mengenai credential/pointer successor bila revoke/purge tidak terikat fase. Dua fungsi Postgres pendek sekarang mengunci identity+operation, memeriksa fase/revision, menutup sesi dan purge atomik; stale no-op diverifikasi pada Neon nyata. Google call di luar transaksi SQL.
- Provider revoke diserialkan dengan owner attempt. Respons/network ambigu menjadi revoke_checking, tidak retry blind atau overlap login baru. Cipher expiry menghapus token tanpa menganggap provider berhasil/lock boleh terbuka. Known failure dapat retry bounded≤12/24jam. Tidak ada token tersisa → manual instructions tanpa retry kosong.
- Retired SQLite backup scrub kini mencakup orphan session/pointer meski credential row sudah tidak ada, menjaga principal lain/file asli, menolak symlink dan operasi unresolved.
- Notes kosong di Sheets dibaca null dan membuat schema validation gagal. Typed parseRow memulihkan content kosong menjadi string kosong; real retention dan unit roundtrip PASS, tanpa menulis ulang konten asli.
- CSP nonce per request dan no unsafe-inline scripts pada produksi; styles inline terbatas untuk Motion/theme, unsafe-eval hanya dev. Valid same-origin form Origin tetap diwajibkan. Referrer policy HTML same-origin menjaga origin POST dan mencegah referrer eksternal; callback tetap no-referrer. Produksi lokal menjalankan UI serta form login303.
- Strict input shape pada link-visible/availability; export menyertakan kolom tambahan entitas dan mengamankan formula CSV dengan whitespace/Unicode control prefix.

## Bukti

`06-security-http-live.json`:dua akun Google nyata, missing/foreign CSRF403, bad/null Origin403, stale context409, foreign task/document/op/file404, invalid input400/413/422, CORS tanpa wildcard, unknown receipt404, private no-store dan unique nonce.

`06-security-browser-production.json`:build produksi loopback, literal stored XSS Notes, tidak ada runtime/CSP violation awal, CSP menolak inline event handler uji, a11y loaded3viewport/zoom200/keyboard focus-return/dark, cached navigation dan storage/cache kosong. Screen-reader named accessibility tree diuji sebelumnya; tidak mengklaim audio screen reader manual.

`06-live-secret-boundary.json`:nilai secret sebenarnya di-scan in-memory terhadap55file bundle/assets,2generatedlogs,24browser responses/HTML/storage/cookies; nilai tidak ditulis ke evidence. Callback query absent. `06-dependency-audit.json`:npm audit0vulnerabilities. Original referensi/prompts dan prefix AGENTS tetap hash-valid.

`06-neon-lifecycle-model.json` adalah real Neon dengan Google/revoke sintetis: modes/freshness403partial/unknown freeze/revoke failure+expiry/concurrency/stale callback. Bukti Google nyata terpisah: keep-file14tab blank+Drive original/spike/container hashes; exact DB Trash+real SIGKILL/resume+post-consent check; disconnect full-cell hash unchanged+same-workspace recovery; Calendar old-event exact-content hash+positive source-marker fallback. Jangan menyebut fault fixture sebagai provider Google failure nyata.

## Risiko dan release blockers

Tidak ada Critical/High lokal yang diketahui setelah temuan di atas diverifikasi. Unknown downstream masih sengaja membekukan workspace; recovery membutuhkan proof, bukan timer/client boolean. Availability ini bukan janji automated recovery di cloud.

- Local hourly maintenance aktif hanya selama proses lokal hidup; logical token expiry sebelum pemakaian dan physical cleanup dengan timestamp fixtures diuji. Purge otomatis saat mesin dan Neon suspend tidak diklaim. Hosted scheduler yang memenuhi retention, quota/cost dan restore-reapply deletion wajib sebelum public release; tidak membuat deployment/paid cron untuk mengatasinya.
- History Neon Free6jam dan deleted-project recovery7hari berbeda dari active-row deletion; restore harus reapply deletion dan revocation. Tidak menjanjikan immediate erasure dari Google history/Trash/backups atau user copies.
- Working title/domain/consent verification, callback separation, host HTTPS/HSTS/cookies, Vercel real multi-instance/termination/timeouts dan host private-cache/PWA headers belum diuji. Semua tetap launch blockers, tanpa deploy otomatis.
- Standard-size snapshot lulus; worst-case bytes/max-content dan kapasitas lebih banyak akun tidak diklaim. Tidak ada AI/team/billing/Rust/alternate productivity DB.
