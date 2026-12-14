# Performa lokal — fase06

1 Desember2026. Node24.11.0, Next16.4.6, React19.3.1, Neon Free AWS Singapore, Google Sheets nyata. Mesin lokal owner, loopback; bukan Vercel atau lima akun Google. **D15:** owner menerima dua akun Google/10sesi untuk gate lokal. Tidak mengklaim kapasitas lima akun dari simulator.

## Fixture dan steady state

Kedua akun memiliki fixture sintetis100projects/1000tasks/200notes/200Document Hub links; entri sintetis lain yang sudah ada dipertahankan. Evidence `06-standard-fixture-{first,second}.json`. Seeding100baris per batch melalui validator, lane Neon, satu Sheets batch per intent; tidak per-row network call. Tidak mengambil binary dokumen atau data BPS.

`node --env-file=.env.local scripts/google-performance-verify.mjs --samples=30`:60read dan60write total,5sesi per akun,30sampel masing-masing aksi per akun. Sampel pertama terpisah sebagai firstRequest, bukan klaim cold host. Intent write mengubah deskripsi task sintetis dan diverifikasi sesudah commit. Pacing minimal4,7s per pasangan untuk menghormati kuota user, bukan maximum-throughput stress.

| Akun anonim | Read p50/p95 | Confirmed write p50/p95 | Google requests per aksi | Payload HTTP maksimum |
|---|---|---|---|---|
|1|1079/1710ms|1630/2076ms|read2GET; write2GET+1batch|727838bytes|
|2|1020/1219ms|1628/2028ms|read2GET; write2GET+1batch|729664bytes|

Semua target warm read≤2500ms/write≤4000ms dan fixed request budget PASS untuk skenario ini. Queue p95=0ms karena steady-state diserialkan per pasangan; admission/network duration juga direkam. Ini bukan bukti contention-load p95. Contention/lost-response/stale-executor dibuktikan terpisah di G02/G03 dan uji lifecycle06. Artefak lengkap `evidence/06-performance-actual.json`. Percobaan awal tanpa pacing berhenti setelah assertion HTTP sekitar15pasangan dan tidak mempunyai status provider tersimpan; tidak dikategorikan sebagai bukti429 nyata. Run lengkap berpacing adalah hasil yang dilaporkan.

## Cold proses dan UI

`production-cold-read-verify.mjs`:6proses Next produksi lokal baru,3per akun. Ready142–236ms, first API read1562–2280ms. Akun Calendar aktif memakai3Google reads, lainnya2. Tidak menyatakan Neon compute/Vercel host cold start teruji. Evidence `06-production-cold-read.json`.

`security-browser-verify.mjs`:30navigasi Tasks/Overview memakai snapshot memory, p9532,5ms,0APIrequests. Browser produksi loopback, reduced motion. Loaded a11y/keyboard/zoom dan responsif terpisah. Evidence `06-security-browser-production.json`.

## Batas

Snapshot masih eager dan bounded pada seluruh tab; response fixture sekitar0,73MB. Tidak ada klaim maximum-length Notes/5000tasks lolos payload/timeout host, atau bahwa semua note bodies sudah lazy-loaded. Sebelum memperluas beta, ukur payload terburuk dan pertimbangkan module projection/pagination tanpa merusak validation/manual-edit safety. Fixed Google request count tidak sama dengan fixed bytes. Actual host throughput, multi-instance, timeout, quota project dan kapasitas lebih banyak akun tetap release checks setelah deployment diizinkan.
