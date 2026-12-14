# Rencana implementasi — 30 November 2026

Audit: paket dokumentasi saja, tanpa Git, app, lockfile, env maupun provider config. Tidak ada source pengguna yang ditimpa. Inventaris hash awal ada di `evidence/baseline-sha256.json`. README, AGENTS, seluruh 11 dokumen awal docs, prompts 00–07 dan guideline lokal dibaca; dua screenshot Worklyze/Folkd diinspeksi. Referensi tidak dieksekusi/disisipkan sebagai produk. Tidak mengakses folder pekerjaan lain.

Keputusan mengikat: D01–D12 tetap; D13 memperbarui eksekusi otomatis. Sheets satu per issuer+subject adalah DB seluruh produktivitas. Drive file, Calendar agenda. Next.js/TypeScript/React, Tailwind variables, Noto lokal 300/400, Lucide, Motion/reduced motion dan native scroll. Branding terpusat; bahasa Indonesia; timezone dikonfirmasi pengguna. Tidak token di browser, DB alternatif, tim, billing, AI, Rust/Tauri, Picker token browser, offline edits atau public sharing. OAuth/vault/control executor adalah rancangan P01–P10 yang belum terbukti. Supabase sebagai workspace DB dan Lenis global bukan keputusan berlaku.

## Struktur dan urutan

Root `src/app` App Router, `src/components` shell/forms/dialog, `src/config` brand, `src/demo` fixture/interaksi hanya memori. Sesudah G01: `src/server` error/validator/control contracts/provisioning state machine, `spike` simulator dan dua proses independen. Sesudah G02 GO: route → auth/origin/CSRF → validator/domain → server repository → serialized executor → Google, tanpa API langsung dari komponen. Semua write expected_version+operation_id+canonical hash; unknown freeze, conflict mempertahankan draft.

| Scope | Dokumen | Fase | Tes |
| --- | --- | --- | --- |
| OAuth/opaque sessions/encrypted vault | SECURITY, spike S1 | 02 | T01–T08 |
| Sheets provisioning, identity isolation, executor | ARCHITECTURE, schema, spike S2–S3 | 02/03/06 | T09–T17,T24,T48 |
| Areas/projects/tasks/subtasks/overview | PRD, schema | 03 | T18–T23 |
| Calendar optional primary | ARCHITECTURE, SECURITY | 04 | T25–T30 |
| Documents/upload/link/original preservation | PRD, schema, SECURITY | 04 | T31–T34 |
| Notes/log/quick links/relations | PRD, schema | 05 | T36,T39 |
| F01 greeting | PRD F01 | 05 | T35 |
| F02 three focus slots including done | PRD F02, schema | 01 demo;03/05 live | T21,T38 |
| F03 progress feedback/rollback | PRD F03 | 01 demo;03/05 live | T20,T23,T38,T50 |
| F04 personal themes | DESIGN_SYSTEM, Settings | 01 demo;05 live | T38,T49 |
| F05 focus mode | PRD F05 | 01 demo;05 | T38,T49–T50 |
| F06 daily reflection | PRD F06, schema | 01 demo;05 live | T36 |
| F07 deterministic recap | PRD F07, schema | 01 preview;05 live | T37 |
| Export/delete/disconnect/retention | SECURITY | 06 | T42–T46 |
| Security, faults, quota/performance | SECURITY, spike, PRD | 02/06 | T24,T39–T48,T51 |
| Visual/a11y/native scroll | DESIGN_SYSTEM | 01/05/07 | T49–T50 |
| Brand/PWA/local handoff | DESIGN_SYSTEM, SECURITY | 07 | T41,T52–T53 |

All later features stay later as enumerated in PRD/BACKLOG: multi-calendar, native Picker, incremental sync, recurring editor/guests/Meet, large upload/preview/OCR, import UI, rich blocks/automation. Full MVP ends at G07, not G03. Each phase report records actual vs blocked tests; compile is not persistence/security evidence.

## Environment, unresolved items and risks

Local needs Node/npm, verified stable pinned dependencies, browser screenshots at 360/768/1440, contrast measurement, keyboard/dialog/zoom/reduced-motion checks. G00 installs nothing. G01 creates only synthetic memory demo.

G02 requires development OAuth client and exact localhost callback, enabled Drive/Sheets/Calendar APIs, two synthetic Google accounts, approved server key handling and a real control/vault/executor adapter. Configure secrets only through local ignored env/secret manager; never chat. No existing configuration found; connected personal services do not authorize using personal data as synthetic fixtures.

| Open | Owner / effect | Independent work |
| --- | --- | --- |
| O01 provider/control cost and retention | Implementer evaluates, owner approves cost; G02 blocked without real adapter | Compare primitives/documentation, fail-closed harness |
| O02 stale caller/in-flight terminal proof | Implementer S2; TTL/fencing not enough for Sheets | Demonstrate counterexamples, freeze unknown |
| O03 brand/domain/OAuth/audience | Owner before live OAuth/release | Working title/config, env placeholders |
| O04 Picker browser-token conflict | Owner after MVP | URL-only demo, no token SDK |
| O05 beta region/capacity/cost | Owner+implementer G02/G06 | Synthetic perf methodology; no scale claim |
| O06 retention/privacy final | Owner before release | Baseline SECURITY, no legal approval claim |
| O07 screenshot rights | Owner before public materials | Internal inspiration only, own UI/logo |
| O08 Google quota/admin restrictions | Implementer with test accounts | Mock faults, no bypass/broad scopes |

Main risks: token exposure and refresh/revoke races; stale executor writing after successor; native-Sheets create response loss (no generated-ID retry); manual edits bypass coordinator; cross-service saga partial commits; destructive cleanup/export snapshot consistency; quota and latency. Fail closed/freeze rather than optimistic success. No production write without S1–S3 live and provider evidence. Actual Vercel multi-instance, HTTPS cookies/headers and live host smoke remain release blockers requiring separate deployment authorization even if local gates pass.
