# Dependensi lokal — 30 November 2026

Registry npm dibaca dengan `npm view <package> version` sebelum instalasi. Versi dipin tepat dan `package-lock.json` disertakan. Node yang dijalankan v24.11.0, npm 11.6.1, macOS lokal. Tidak mengubah instalasi global.

| Paket | Versi dipakai |
| --- | --- |
| next / eslint-config-next | 16.4.6 |
| react / react-dom | 19.3.1 |
| tailwindcss / @tailwindcss/postcss | 4.3.5 |
| lucide-react | 1.84.0 |
| motion | 14.14.0 |
| typescript | 6.0.3 |
| eslint | 9.39.5 |
| @playwright/test | 1.65.1 |
| @axe-core/playwright | 4.14.1 |

Dokumentasi resmi yang dibaca: [Next installation](https://nextjs.org/docs/app/getting-started/installation), [Tailwind PostCSS](https://tailwindcss.com/docs/installation/using-postcss), [Motion accessibility](https://motion.dev/docs/react-accessibility), [Lucide React](https://lucide.dev/guide/react), [typescript-eslint dependency versions](https://typescript-eslint.io/users/dependency-versions/), [TypeScript 7 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/).

Temuan actual: latest TypeScript registry 7.0.2 gagal lint karena compiler API belum didukung typescript-eslint. Dipilih 6.0.3 stabil yang didukung (<6.1). ESLint latest 10.16.0 memicu peer warnings plugin import/jsx-a11y/react bawaan eslint-config-next; dipilih latest 9.x 9.39.5 agar peer valid. npm menandai ESLint 9 end-of-support; ini risiko tooling development, bukan runtime, perlu update bersama plugin Next ketika kompatibel. Tidak menonaktifkan pemeriksaan lint untuk menutupinya.

Instalasi menggunakan `--ignore-scripts --no-fund` dan cache temporer. Build native Next berhasil tanpa menjalankan script referensi. `npm install` melaporkan 0 vulnerabilities; hasil audit terpisah ada pada evidence bila dijalankan. Build awal dalam sandbox gagal host keychain `SecItemCopyMatching -50`; eksekusi lokal dengan izin tool menyelesaikan build. Tidak ada auto-review rejection atau cloud resource.

Fase04: Luxon3.7.2 stable release verified via npm registry and official API docs (moment.github.io/luxon/api-docs), Node>=12, pinned for server-only IANA/DST conversion and ambiguous local times. Temporal polyfill0.5.1 evaluated but stable-major Luxon chosen. No client token SDK introduced; no need client timezone library bundle. Sharp existing Next transitive dependency used only for synthetic PNG/JPEG test fixtures, not a new app dependency.

Fase06: fflate0.8.3 stable latest verified from official npm registry, pinned exact. Official repository README zipSync/unzipSync usage reviewed30November2026: https://github.com/101arrowz/fflate . Server-only bounded in-memory ZIP export (64MiB raw cap); no new third-party data service or private export URL. Google revoke documentation verified: https://developers.google.com/identity/protocols/oauth2/web-server#tokenrevoke — combined grant revocation affects all scopes for that user/project, propagation may lag. OIDC Google prompt select_account documented; password re-entry/auth_time enforcement is not assumed from undocumented max_age behavior.

D55 —4Desember2026: npm view verified @tiptap/react, @tiptap/pm, @tiptap/core, @tiptap/starter-kit, @tiptap/extension-task-list and @tiptap/extension-task-item latest stable3.35.1. Installed exact with --ignore-scripts --no-fund, lockfile pinned; install audit509packages/0vulnerabilities. Official docs reviewed: https://tiptap.dev/docs/editor/getting-started/install/react and /nextjs (immediatelyRender:false), https://tiptap.dev/docs/editor/extensions/functionality/starterkit (including undo/list keymaps, optional link disabled), https://tiptap.dev/docs/editor/extensions/nodes/task-item and /task-list (checkbox/nested). Local package source confirms orderedList attrs start and type:null. All editor dependencies are local OSS packages, no Tiptap cloud/account/service. Initial sandbox npm view Keychain -50 resolved with authorized local registry call; no approval rejection.
