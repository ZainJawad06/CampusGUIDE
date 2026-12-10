# CampusGuide — Project Context

> **If starting a new session, read this file first**, followed by [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) and [docs/TODO_VERIFY.md](docs/TODO_VERIFY.md).

## Current State (Master Prompt 5)

CampusGuide implements the complete Prompts 1–5 codebase:

- **User Portal (`/c/:datasetId/*` + root convenience redirects):** Paper & Ink mobile-first design across Home, Location Card (`/l/:locationId`), First-Day Checklist (`/checklist/:role?`), Search (`/search`), Offline Emergency (`/emergency`), More & Privacy (`/more`, `/privacy`), and first-visit Language Chooser (`en`, `kn`, `hi`, `ta`, `te`).
- **Data Layer & Resilience:** `resolveDefaultDataService()` selects Firestore (`live -> IndexedDB persistence -> bundled public/data/*.json`) via `createLazyFirestoreDataService()` when `VITE_DATA_SOURCE=firebase` or Firebase config is present, or `mockAdapter` for local mock/tests. `AppErrorBoundary` guards both root and nested routes.
- **PWA & Fonts:** Self-hosted `woff2` subsets for Newsreader, Courier Prime, and Noto Sans/Serif (`kn`, `hi`, `ta`, `te` lazy-loaded on demand), Workbox offline precache (`dist/sw.js`), custom home install prompt, update toast (deferred on `/emergency`).
- **Admin Portal (`/admin/*`):** Restyled in Paper & Ink, lazily split so visitor entries never load Auth, Admin, `qrcode`, or `papaparse`. Includes translation-missing counters, Publish confirmation summary, A4 QR sheet generator, feedback inbox, and sanitized zero-result search log.
- **Pending Human Inputs (WP11–WP12 Gate):** Real verified emergency numbers, supervisor phone/email, `.env.local` + Firebase login for seeding/deploying to `campusguide-demo-be450`, final Hosting domain confirmation for `qr-sheet.pdf`, native-speaker review sign-off, and physical-device/emulator tests (Java is not installed in the current environment).

## Architecture & Folder Map

```text
├── firebase.json                 # CSP/security/cache headers + SPA rewrite + emulator ports
├── firestore.rules / indexes.json
├── public/data/                  # Offline JSON fallback (datasets.json, demo/, sample-college/)
├── scripts/                      # validate-data.ts (--strict), check-i18n.ts, Firebase admin CLIs
├── src/
│   ├── app/                      # auth.tsx, guards.ts, providers.tsx, router.tsx, lazyRoutes.tsx, layout.tsx
│   ├── components/               # Paper & Ink UI, AppErrorBoundary, PwaUpdateToast/InstallBanner, artefacts/
│   ├── data/                     # provider.tsx, firestoreAdapter.ts, fallbackChain.ts, sanitize.ts, schemas/
│   ├── features/user/            # Home, LocationCard, Checklist, Search, Emergency, FeedbackSheet, More
│   ├── features/admin/           # AdminLogin, Dashboard, Editors, Publish, QrSheet, Feedback, SearchLog
│   ├── i18n/                     # i18next config, languages.ts, locales/{en,kn,hi,ta,te}.json
│   ├── lib/                      # hours/, search/, publish/, csv/, qr/, completeness/, firebase/, a11y/
│   └── styles/                   # theme.css, components.css, grain.css, fonts.css + fonts-{kn,hi,ta,te}.css
└── tests/                        # Unit, integration, rules, a11y (axe), PWA, resilience tests
```

## Firebase Project & Admin Records

- **Emulator project alias (`default`):** `demo-campusguide`
- **Production project alias (`prod`):** `campusguide-demo-be450` (Spark plan, Firestore region `asia-south1`, Email/Password Auth + Hosting enabled; Platform Owner doc `admins/wqfH6KuNlHR1KyDCgvzliIakhcJ3`; public web config kept out of git in `.env.local`).
- **Deployed public URL:** _Pending human Firebase login, verified emergency numbers, and final domain confirmation (WP11/WP12 gate)._
- **Admin emails:** Real personal emails/passwords are never stored in the repository; dev-only presets in `AdminLoginPage.tsx` are stripped from production builds via `import.meta.env.DEV`.

## Known Limitations

See [docs/LIMITATIONS_AND_FUTURE_SCOPE.md](docs/LIMITATIONS_AND_FUTURE_SCOPE.md): Web Speech accuracy/network dependence, client-clock open/closed estimation, machine-assisted Indian-language translations pending native review, Spark-plan quota limits without server-side increment/abuse blocking, and unrun Java-dependent emulator / physical-device checks in the current workspace.

## Decisions

1–6. _(From Prompt 1 — unchanged)_ 7. **Dataset folder layout:** Bundled datasets stay at `public/data/<datasetId>/`; `public/data/library/` holds Prompt 2 starter CSVs and is excluded from `datasets.json`. 8. **Shared timing grammar placement:** `src/lib/csv/timingGrammar.ts` shared across admin editors and CSV tools while keeping `src/lib/hours/` focused on open/closed evaluation. 9. **Supervisor `admins/{uid}` creation guard:** Pass `createdForDataset` on Editor creation so `firestore.rules` validates caller Supervisor role without Cloud Functions. 10. **Windows WDAC Workbox compatibility:** Added `@rollup/wasm-node` devDependency override in `package.json` so `vite-plugin-pwa` builds cleanly without native `.node` addons under Windows Application Control. 11. **Split Firebase env helpers (`src/lib/firebase/env.ts`) & lazy adapters:** Separated `hasFirebaseConfig()` from `firebase/app`/`firebase/firestore` and lazy-loaded `firestoreAdapter` in `provider.tsx` + `firebase/auth` in `auth.tsx`, removing ~215 KB gzip of unused Firebase JS from initial visitor loads and pushing mobile Lighthouse Performance from `81` to `91`. 12. **Accessibility accent adjustment:** Darkened `--terracotta` from `#c4543a` to `#ad4027` in `src/styles/theme.css` to meet WCAG 2.1 AA >= 4.5:1 text contrast on `--cream-text` / `--paper` across all 5 languages (`axe-core`: 0 critical/serious violations). 13. **Strict release validation gate (`--strict`):** Kept `npm run validate:data` passing for offline dev/CI while adding `npm run validate:data -- --strict` to fail loudly (`exit 1`) on `TODO-VERIFY` markers, placeholder `qrBaseUrl`, or placeholder phone numbers (`+91 00000 ...`), plus runtime phone suppression (`isVerifiedDisplayPhone`) on non-demo datasets. 14. **Prettier `endOfLine: auto` & `.prettierignore`:** Added `endOfLine: auto` so Windows CRLF/LF checkouts pass `npm run format:check` cleanly without cross-OS line-ending churn.
