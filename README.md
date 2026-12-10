# CampusGuide

Multilingual, offline-capable campus information web application for students, parents, visitors, and applicants. Supports isolated campus datasets, Firebase Auth & Firestore with a three-tier resilience chain (`live -> cache -> bundled`), PWA offline precaching + emergency panel, role-scoped Admin Portal (`/admin/*`), and self-hosted multilingual typography (`en`, `kn`, `hi`, `ta`, `te`).

## Features

- **Five-language UI & Content (`en`, `kn`, `hi`, `ta`, `te`):** Self-hosted `woff2` subsets (`fonts.css` + lazy Indic font CSS per active language), first-visit chooser, persistent `localStorage` choice, English fallback for missing fields.
- **Situation-First Search + Voice Search:** Powered by Fuse.js (`search/index.ts`) supporting location names, transliterated `altNames.roman`, Disambiguation/Did-You-Mean groups (`"gate"`, `"lab"`), urgent situations (`"I feel dizzy"`), checklists, and Web Speech API mic input.
- **Open/Closed & Holiday Badges:** Shared visibility-pausing 30-second ticker (`useCampusNow`) in dataset timezone (`Asia/Kolkata`), lunch breaks, and active date overrides.
- **Offline PWA + Instant Emergency Panel:** Precache of app shell, fonts, and `public/data/*.json` via Workbox (`vite-plugin-pwa`). Emergency panel (`/c/:id/emergency`) renders offline immediately with bundled + `localStorage`-cached contacts.
- **Role-Scoped Admin Portal (`/admin/*`):** Styled in the shared "Paper & Ink" theme, code-split out of the visitor entry bundle. Supports Platform Owners, Supervisors, and Editors; per-language missing-translation counts; Publish confirmation summary + `TODO-VERIFY` guard; printable A4 QR sheets (ECC Q); anonymous feedback inbox & sanitized zero-result search logs.

## Tech Stack

- **Frontend:** React `18.3.1`, TypeScript `6.0.3`, Vite `8.4.2`, React Router `7.18.7`, Tailwind CSS `4.3.5`, `i18next` / `react-i18next`, `zod`, `fuse.js`.
- **Backend / Hosting (Spark plan, zero Cloud Functions):** Modular Firebase Web SDK (`firebase` `13.4.0`: Auth + Firestore multi-tab persistent cache + optional App Check) and Firebase Hosting.
- **PWA & Tooling:** `vite-plugin-pwa`, `qrcode`, `papaparse`, `fflate`, ESLint, Prettier, Vitest, `axe-core`.

## Folder Map

```text
.
├── .env.example / .env.emulator   # Public web config templates (never commit .env.local or keys)
├── .firebaserc / firebase.json    # Project aliases + CSP/security/cache headers + SPA rewrite
├── firestore.rules / indexes.json # Strict scoped rules (public bundles & create-only logs)
├── public/data/                   # Bundled offline JSON fallback (datasets.json, demo/, sample-college/)
├── scripts/                       # validate-data.ts (--strict), check-i18n.ts, seed/export/admin CLIs
├── src/
│   ├── app/                       # auth, guards, providers, router, lazyRoutes, layout
│   ├── components/                # Shared Paper & Ink UI, ErrorBoundary, Pwa toast/banner, SVGs
│   ├── data/                      # DataService, firestoreAdapter, fallbackChain, sanitize, schemas
│   ├── features/
│   │   ├── user/                  # Home, LocationCard, Checklist, Search, Emergency, FeedbackSheet, More
│   │   └── admin/                 # Login, Dashboard, Editors, Publish, QrSheet, Feedback, SearchLog
│   ├── i18n/                      # i18next setup, language metadata, locales/{en,kn,hi,ta,te}.json
│   ├── lib/                       # hours, search, publish, csv, qr, completeness, firebase, a11y
│   └── styles/                    # Paper & Ink tokens, component classes, grain, self-hosted fonts
├── tests/                         # Unit, component, integration, rules, a11y, PWA, resilience suites
└── docs/                          # Audits, checklists, privacy, demo script, viva notes, setup guides
```

## Setup & Environment Variables

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your Firebase web config (or leave unset / set `VITE_DATA_SOURCE=mock` to run purely against bundled `public/data/*.json`). See `.env.example` for all flags including `VITE_DATA_SOURCE`, `VITE_DEFAULT_DATASET`, and optional `VITE_ENABLE_APP_CHECK`.
3. Validate data and translations:
   ```bash
   npm run validate:data
   npm run check:i18n
   ```
4. Start dev server:
   ```bash
   npm run dev
   ```

## Emulator Workflow (Requires JDK 21+)

1. Terminal 1: `npm run emulators` (Auth `9099`, Firestore `8080`, Hosting `5000`, UI `4000`).
2. Terminal 2:
   ```bash
   npm run seed -- --dataset all --allow-todo-verify --publish-valid
   npm run create:admin -- --create-auth --password <dev-pass> --name "Demo Supervisor" --email sup@example.invalid --dataset demo --role supervisor
   npm run dev:emu
   ```

## Seed, Publish, Export & Deploy Workflow

1. Replace all placeholder phones and `TODO-VERIFY` markers (see [docs/TODO_VERIFY.md](docs/TODO_VERIFY.md)). Run strict pre-release validation:
   ```bash
   npm run validate:data -- --strict
   ```
2. Seed drafts to Firestore (`npm run seed -- --prod ...`), review and **Publish** from `/admin`, then export the live snapshot back to bundled JSON:
   ```bash
   npm run export:snapshot -- --prod --to-fallback
   ```
3. Build and deploy Hosting + Firestore rules & indexes:
   ```bash
   npm run build
   npm run deploy
   ```

## Test & Verification Commands

- `npm run lint` — ESLint (`0` errors / `0` warnings expected)
- `npm run typecheck` — `tsc --noEmit`
- `npm run build` — Production build + service worker generation
- `npm test` — Vitest unit, accessibility (`axe-core`), PWA, fallback, and resilience suites
- `npm run test:rules` / `npm run test:integration` — Emulator-backed security rules and integration suites (requires Java)
- `npm run validate:data` / `npm run validate:data -- --strict` — Bundled dataset schema & release verification
- `npm run check:i18n` — Verifies key parity across `en`, `kn`, `hi`, `ta`, `te`

## Adding a Location or Language

- **Add a location:** Add it in `/admin/d/<datasetId>/locations` (Supervisor reviews & publishes) or via CSV import, never renaming existing location IDs printed on physical QR stickers. Then re-export snapshot (`npm run export:snapshot -- --to-fallback`).
- **Add a language:** Add metadata in `src/i18n/languages.ts`, add a locale file in `src/i18n/locales/`, lazy-import its font CSS in `src/i18n/index.ts`, extend `SupportedLangSchema` in `src/data/schemas/l10n.ts` and `isValidLang()` in `firestore.rules`, then run `npm run check:i18n`.

## Troubleshooting & Credits

- **Windows Application Control blocking native `rollup`:** Handled via `@rollup/wasm-node` override in `package.json`.
- **`validate:data --strict` fails:** Check [docs/TODO_VERIFY.md](docs/TODO_VERIFY.md) — emergency placeholder numbers (`+91 00000 ...`) and `TODO-VERIFY` strings block strict release validation.
- See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md), and [docs/TESTING_P3.md](docs/TESTING_P3.md).
