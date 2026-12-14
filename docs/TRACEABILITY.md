# Peta requirement ke fase dan tes

Peta ini membantu reviewer memastikan scope tidak hilang saat prompt dijalankan. Semua tes aplikasi masih rencana; status aktual kelak di phase reports/test-results.

| Requirement | Spesifikasi | Fase/gate | Tes minimum |
|---|---|---|---|
| Sheets per user FINAL + per-account isolation | PRD, ARCHITECTURE, DATABASE_SCHEMA | 02/03/06, G02/G03/G06 | T08–T14, T18, T24, T41 |
| Secure Google OAuth/session no-browser-token | SECURITY, spike S1 | 02, G02 | T01–T08 |
| Multi-instance concurrency/idempotency | ARCHITECTURE, spike S2/S3 | 02/03/06, G02/G03/G06 | T09–T17, T21, T23 |
| Provisioning/resume/discovery, originals preserved | ARCHITECTURE, SECURITY | 02/04/06 | T09–T12, T32–T34, T43–T45 |
| Core optional classification/status/progress | PRD, schema | 03, G03 | T18–T23 |
| Calendar source of truth optional | PRD, ARCHITECTURE, SECURITY | 04, G04 | T25–T30 |
| Drive files + Document Hub | PRD, schema, SECURITY | 04, G04 | T31–T34 |
| F01 Dynamic Greeting | PRD F01, DESIGN_SYSTEM | 05, G05 | T35 |
| F02 Daily Focus (tiga slot termasuk done) | PRD F02, schema DailyFocus | 03/05, G03/G05 | T21, T38 |
| F03 Progress Feedback | PRD F03, DESIGN_SYSTEM | 03/05, G05 | T20, T23, T38, T50 |
| F04 Personal Themes | PRD F04, Settings, DESIGN_SYSTEM | 01/05, G01/G05 | T38, T49 |
| F05 Focus Mode | PRD F05, DESIGN_SYSTEM | 01/05, G05 | T38, T49–T50 |
| F06 Daily Reflection | PRD F06, schema Reflections | 05, G05 | T36 |
| F07 Weekly Recap | PRD F07, schema derived rules | 05, G05 | T37 |
| Notes, links dan Daily Log | PRD, schema | 05, G05 | T36, T39 |
| Export/deletion/disconnect and retention | SECURITY | 06, G06 | T42–T46 |
| Realistic failures + safe retry | ARCHITECTURE error catalog | 02–06 | T10–T17, T23, T25, T27, T30–T32, T45, T47–T48 |
| Noto300/400, references, a11y/motion/native scroll | DESIGN_SYSTEM | 01/05/07 | T49–T50 |
| Branding config + PWA | DESIGN_SYSTEM, SECURITY | 07, G07 | T41, T52–T53 |
| Performance/quota | PRD, spike S4 | 02/06 | T51 |
| No app implementation/deploy in documentation task | README, AGENTS, prompt00 | Paket sekarang; G00 no-code | PACKAGE_VERIFICATION |
| Actual Vercel multi-instance safety | spike S4 release blocker | Setelah izin deploy terpisah | Platform preview matrix; belum dijalankan |

PRD acceptance A01→T24/T41; A02→T09/T10; A03→T11/T12; A04→T18/T21/T38; A05→T26/T27; A06→T31–T34; A07→T35–T38; A08→T42–T46; A09→T49/T50; A10→T13–T17/T23/T47.

Keputusan yang belum terbukti tetap di DECISIONS O01–O08. Read-only/mock success tidak mengganti live integration evidence. Fitur later hanya memiliki test ketika scope disetujui; tidak menjadi scope creep MVP.
