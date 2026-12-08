# CampusGuide — Project Context

## Project Goal

**CampusGuide** (constant `APP_NAME` in `src/app/constants.ts`) is a multilingual campus information web app for students, parents, visitors, and applicants. Visitors can look up campus places, see directions and documents to carry, check timings, and reach emergency contacts. All data is curated and approved by the institution—there is no generative AI at runtime.

This repository currently implements **Prompt 1 (Foundation Only)**: directory structure, Zod schemas, `DataService` / `AdminService` contracts, dataset validation CLI, self-hosted fonts, i18n, route guards, and a walking skeleton proving JSON data flows from `public/data/` to the UI.

## Architecture Summary

### Multi-Dataset Isolation

One deployment serves multiple completely isolated datasets under `public/data/<datasetId>/` (and later Firestore).

- `/` redirects to `/c/${VITE_DEFAULT_DATASET}` (default `demo`).
- `/c/:datasetId` — Campus home (lists non-deleted locations).
- `/c/:datasetId/l/:locationId` — QR landing location card (`locationId` normalized to uppercase).
- `/c/:datasetId/checklist/:role?` — First-day checklist (`student`, `parent`, `visitor`, `applicant`).
- `/c/:datasetId/search` — Search page (placeholder; Fuse.js logic arrives in prompt 4).
- `/c/:datasetId/emergency` — Emergency contacts panel (placeholder).
- `/c/:datasetId/privacy` — Privacy note placeholder.
- Datasets with `isDemo: true` display a demo banner on every user route.
- Datasets with `status: "draft"` are rejected from public `DataService` reads.

### Admin Portal & Roles

- `/admin/login` — Dev-only fake role picker when `!import.meta.env.PROD && VITE_DEV_FAKE_AUTH === 'true'`; disabled in production builds.
- `/admin` — Managed dataset list (filtered by role and `datasetIds`).
- `/admin/d/:datasetId` — Dataset dashboard with 15 placeholder child routes (`setup`, `import`, `export`, `locations`, `journeys`, `situations`, `ambiguity`, `notices`, `emergency`, `overrides`, `feedback`, `search-log`, `settings`, `qr-sheet`, `publish`), all marked `"Coming in prompt 3"`.

Roles (`AdminUser.role`):

- `owner`: platform-level; can access all datasets and create new datasets.
- `supervisor`: scoped to `datasetIds`; can edit and publish those datasets.
- `editor`: scoped to `datasetIds`; drafts only.

## Tech Stack (Installed Versions)

- **Node**: v24.21.0 (Node 20+ required)
- **React / React DOM**: `18.3.1`
- **Vite**: `8.4.2` (`@vitejs/plugin-react` `6.3.1`)
- **TypeScript**: `6.0.3` (strict mode + `noUncheckedIndexedAccess`)
- **Tailwind CSS**: `4.3.5` (`@tailwindcss/vite` `4.3.5`)
- **React Router DOM**: `7.18.7` (`createBrowserRouter`)
- **i18next / react-i18next**: `27.2.11` / `18.0.3`
- **Zod**: `4.6.7`
- **Fuse.js**: `7.5.0` (installed only; search implemented in prompt 4)
- **Vitest / Testing Library**: `5.1.2` / `@testing-library/react` `16.3.3` / `@testing-library/jest-dom` `8.0.0` / `jsdom` `31.0.1`
- **ESLint / Prettier / tsx**: `10.16.0` / `3.10.2` / `4.23.15`
- **Self-hosted Fonts**: `@fontsource/noto-sans` (`5.3.1`), `@fontsource/noto-sans-kannada` (`5.3.1`), `@fontsource/noto-sans-devanagari` (`5.3.2`), `@fontsource/noto-sans-tamil` (`5.3.1`), `@fontsource/noto-sans-telugu` (`5.3.1`)

## Folder Map

```text
.
├── .env.example                 # VITE_DEFAULT_DATASET, VITE_DEV_FAKE_AUTH
├── .gitignore
├── .prettierrc
├── eslint.config.js
├── firebase.json                # Minimal SPA rewrite placeholder
├── firestore.rules              # Deny-all placeholder until prompt 3
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── PROJECT_CONTEXT.md
├── README.md
├── public/data/
│   ├── README.md
│   ├── datasets.json            # Index of bundled datasets
│   ├── demo/                    # Fictional multilingual demo dataset (6 locations)
│   └── sample-college/          # Minimal English-only dataset with overlapping GATE-MAIN id
├── scripts/
│   └── validate-data.ts         # Schema + cross-reference + language coverage validator
├── src/
│   ├── main.tsx                 # App entry point
│   ├── app/
│   │   ├── constants.ts         # APP_NAME, DEFAULT_DATASET_ID
│   │   ├── auth.tsx             # AuthContext + dev-only preset users
│   │   ├── guards.ts            # Role, dataset scope, and prod fake-auth lock guards
│   │   ├── layout.tsx           # UserLayout shell (header, demo banner, emergency bar, footer)
│   │   ├── providers.tsx        # AppProviders (i18n, auth, data)
│   │   └── router.tsx           # createBrowserRouter & createAppRoutes
│   ├── components/              # Shared UI (LanguageSwitcher, DemoBanner, EmergencyBar, NotFoundView)
│   ├── data/
│   │   ├── schemas/             # Zod schemas + L10n helpers (getText, missingLanguages)
│   │   ├── types.ts             # Re-exported inferred TypeScript types
│   │   ├── dataService.ts       # Public DataService interface
│   │   ├── adminService.ts      # AdminService interface signatures (no impl yet)
│   │   ├── mockAdapter.ts       # Fetch-based bundled JSON adapter + in-memory logs
│   │   ├── fallbackChain.ts     # Documented live -> cache -> bundled skeleton
│   │   └── provider.tsx         # DataProvider, useDataset, useLanguage, useDatasetLanguages
│   ├── features/
│   │   ├── user/                # HomePage, LocationPage, ChecklistPage, SearchPage, EmergencyPage, PrivacyPage
│   │   └── admin/               # AdminLoginPage, AdminLayout, AdminDatasetsPage, AdminDatasetLayout, placeholders
│   ├── i18n/
│   │   ├── languages.ts         # Single source of truth for supported languages (en, kn, hi, ta, te)
│   │   ├── index.ts             # i18next config, storage key cg.lang, html lang + font class sync
│   │   ├── locales/             # en.json, kn.json, hi.json, ta.json, te.json
│   │   └── REVIEW_NEEDED.md     # Machine-drafted translation review notice
│   ├── lib/
│   │   ├── hours/               # Placeholder for prompt 4
│   │   ├── search/              # Placeholder for prompt 4
│   │   ├── voice/               # Placeholder for prompt 4
│   │   └── qr/                  # Placeholder for prompt 4
│   └── styles/
│       └── index.css            # Tailwind v4 @theme tokens & @fontsource imports
└── tests/                       # Vitest unit and integration tests
```

## Data Model Summary

Defined with Zod in `src/data/schemas/`:

- **L10n**: `{ en: string (non-empty), kn?, hi?, ta?, te? }`. `getText(l10n, lang)` falls back to `en`. `missingLanguages(item, requiredLangs)` recursively checks all `L10n` fields in an item.
- **DatasetConfig**: `id` (slug, 3–30 chars), `name` (L10n), `isDemo`, `status` (`draft | active`), `languages` (always includes `en`), `defaultLanguage`, `timezone` (`Asia/Kolkata`), `supervisor`, `qrBaseUrl`.
- **Location**: `id` (`^[A-Z0-9]+(-[A-Z0-9]+)*$`), `category`, `name`, `altNames`, `description?`, `whereText`, `tags`, `timings`, `open24x7`, `contacts`, `documents`, `nearbyIds`, `reviewedBy`, `verifiedAt?`, `verifiedBy?`, `updatedAt`, `deleted`.
- **Timings**: `{ weekly: { mon..sun: [open "HH:MM", close "HH:MM"][] } }` with `open !== close`.
- **Journey**: `role` (`student | parent | visitor | applicant`), `title`, `steps` (`order`, `locationId`, `note?`).
- **Situation**: `id`, `phrases`, `tags`, `locationIds`, `isEmergency`.
- **AmbiguityGroup**: `id`, `terms`, `options` (minimum 2 `{ locationId, difference }`).
- **Notice**: `id`, `text`, `startAt`, `endAt`, `severity` (`info | warning`), `locationId?`.
- **EmergencyContact**: `id`, `label`, `phone`, `order`, `icon`.
- **Override**: `id`, `date` (`YYYY-MM-DD`), `scope` (`"all"` or `locationId`), `type` (`closed | special`), `hours?`, `reason`.
- **Feedback** & **SearchLogEntry**: typed validation schemas for visitor reports and search logs.
- **AdminUser**: `{ uid, name, email, role, datasetIds, active }`.
- **DatasetData**: full dataset bundle + `meta: { source, version, updatedAt }`.

## DataService Contract

All UI components interact with data solely through `DataProvider` (`useDataService`, `useDataset`, `useLanguage`, `useDatasetLanguages`):

- `listDatasets(): Promise<DatasetConfig[]>` — public (`active`) datasets only.
- `getDataset(datasetId): Promise<DatasetData | null>` — returns `null` for missing or `draft` datasets.
- `subscribeDataset(datasetId, onData, onError): () => void` — subscription abstraction for live updates in prompt 3.
- `submitFeedback(datasetId, feedback): Promise<void>` — in-memory mock in prompt 1.
- `logSearch(datasetId, entry): Promise<void>` — in-memory mock in prompt 1.

## Decisions

1. **Repository root placement**: The workspace `D:\CDS REVA\CampusGUIDE` already contained `.git`, so files were scaffolded directly at the repository root rather than creating a nested `campusguide/` directory.
2. **Tailwind CSS v4**: Installed `tailwindcss` `4.3.5` with `@tailwindcss/vite` and `@theme` CSS tokens in `src/styles/index.css` instead of a legacy `tailwind.config.js`.
3. **Demo canteen ambiguity**: Added a 6th demo location (`CANTEEN-SOUTH`) alongside `CANTEEN-MAIN` so the required canteen `AmbiguityGroup` (minimum 2 options) passes strict cross-reference validation against `locations.json`.
4. **React Router v7 data router**: Used `react-router-dom` `7.18.7` with `createBrowserRouter` in `src/main.tsx` and exported `createAppRoutes()` so Vitest tests can mount the identical route tree via `createMemoryRouter`.
5. **Active dataset language resolution**: `DataProvider` resolves the active language from `localStorage` (`cg.lang`) -> browser language (if enabled in the active dataset) -> dataset `defaultLanguage`, without overwriting `cg.lang` when a user temporarily visits an English-only dataset like `sample-college`.
6. **Testable `validate:data`**: `scripts/validate-data.ts` exports `validateDataDirectory(dataRoot)` so Vitest can test fixture directories directly without spawning a subprocess.
