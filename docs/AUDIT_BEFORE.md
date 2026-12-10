# WP0 Baseline Audit (`AUDIT_BEFORE.md`)

**Date:** 2026-12-10  
**Branch:** `prompt-5` (branched from `main` at `62453a0`)  
**Repository stats (`src/` & `tests/`):** 172 files in `src/` (27,808 lines), 23 files in `tests/` (plus 2 co-located `.test.ts` files inside `src/lib/`).

---

## 1. Build, Lint, Typecheck, Tests & Data Validation

### `npm run build` (`tsc --noEmit && vite build`)
- **Exit code:** `0` (`✓ 343 modules transformed`, `built in 845ms`)
- **Warning:** `Some chunks are larger than 500 kB after minification`
- **Bundle sizes (JS / CSS / HTML):**
  - `dist/index.html`: `0.40 kB` (gzip `0.27 kB`)
  - `dist/assets/index-Cldctalf.css`: `78.09 kB` (gzip `13.60 kB`)
  - `dist/assets/index-BhhupRpL.js`: `1,558.46 kB` (gzip `451.56 kB`) — **single monolithic entry chunk** containing visitor portal, admin portal, Firebase Auth/Firestore, Fuse.js, `qrcode`, `papaparse`, `fflate`, and `zod`.
  - **Font assets emitted into `dist/assets/`:** 136 `.woff`/`.woff2` files from `@fontsource/noto-sans*` including unused `cyrillic`, `cyrillic-ext`, `greek`, `greek-ext`, `vietnamese`, and legacy `.woff` duplicates (4.87 kB – 83.25 kB each). Newsreader, Courier Prime, and Noto Serif Indic fonts are still loaded via external Google Fonts `@import` in `src/styles/fonts.css` (not offline-ready).

### `npx tsc --noEmit`
- **Exit code:** `0` (0 errors, 0 warnings)

### `npm run lint` (`eslint .`)
- **Exit code:** `0` (0 errors, 3 warnings):
  - `src/components/artefacts/CategoryThumb.tsx:16,189` — `react-refresh/only-export-components`
  - `src/features/user/PortalShell.tsx:115` — `react-refresh/only-export-components`

### `npm test` (`vitest run --exclude tests/rules/** --exclude tests/integration/**`)
- **Exit code:** `0` — **17 test files passed (74 tests)** in 10.12s:
  - `tests/schemas.test.ts` (7), `tests/validateData.test.ts` (2), `tests/guards.test.tsx` (3), `tests/routing.test.tsx` (4), `tests/language.test.tsx` (2)
  - `tests/data/fallbackChain.test.ts` (5), `tests/data/firestoreCodec.test.ts` (2), `tests/data/sanitize.test.ts` (3)
  - `tests/completeness/computeCompleteness.test.ts` (4), `tests/publish/publishEngine.test.ts` (8), `tests/qr/qrSheet.test.ts` (5)
  - `tests/csv/csvLibrary.test.ts` (19), `tests/csv/importPreview.test.ts` (1), `tests/csv/exportReimport.test.ts` (2)
  - `tests/admin/editors.test.tsx` (3), `tests/admin/adminGuards.test.tsx` (2), `tests/admin/publishAndLogs.test.ts` (2)
- **Gap found:** `src/lib/hours/hours.test.ts` and `src/lib/search/search.test.ts` are **not** picked up by `npm test` because `vite.config.ts` restricts `test.include` to `['tests/**/*.test.{ts,tsx}']`.
- **Emulator suites (`test:rules`, `test:integration`):** Not run in WP0 because `java` is not currently installed/on `PATH` in this environment.

### `npm run validate:data` (`tsx scripts/validate-data.ts`)
- **Exit code:** `0` — All bundled datasets valid:
  - `demo`: all 8 JSON files valid (`en` 56/56 100%, `kn` 56/56 100%, `hi` 56/56 100%, `ta` 55/56 98%, `te` 56/56 100%)
  - `sample-college`: all 8 JSON files valid (`en` 4/4 100%)

---

## 2. Dependency Report

### `npx depcheck`
- **Unused `dependencies` reported:**
  - `@fontsource/noto-sans`, `@fontsource/noto-sans-devanagari`, `@fontsource/noto-sans-kannada`, `@fontsource/noto-sans-tamil`, `@fontsource/noto-sans-telugu` (imported via CSS in `src/styles/index.css`, which `depcheck` does not trace — will be superseded/cleaned up in WP1 self-hosted font subsetting)
  - `@hookform/resolvers` (genuinely unused)
  - `react-hook-form` (genuinely unused)
- **Unused `devDependencies` reported:**
  - `tailwindcss` (imported via `@import 'tailwindcss'` in CSS + `@tailwindcss/vite`, required peer/plugin)

### `npm outdated`
| Package | Current | Latest | Notes |
|---|---:|---:|---|
| `@hookform/resolvers` | 7.0.9 | 7.0.13 | Unused (candidate for removal in WP9) |
| `react-hook-form` | 7.92.0 | 7.93.0 | Unused (candidate for removal in WP9) |
| `fflate` | 0.7.5 | 0.8.4 | Used for snapshot `.zip` |
| `firebase` | 13.4.0 | 13.5.0 | Patch/minor; 13.5.0 also resolves `@grpc/grpc-js` audit chain |
| `firebase-admin` | 14.5.1 | 14.6.0 | Dev/script only |
| `firebase-tools` | 15.37.0 | 15.39.0 | Dev only |
| `react` / `react-dom` | 18.3.1 | 19.3.1 | Stay on React 18 (major) |
| `@types/react` / `@types/react-dom` | 18.3.32 / 18.3.7 | 19.3.3 / 19.3.0 | Match React 18 |
| `typescript` | 6.0.3 | 7.0.2 | Stay on 6.x (major) |

### `npm audit --omit=dev`
- **4 high-severity vulnerabilities** (all in `@grpc/grpc-js <=1.13.5` pulled transitively via `firebase@13.4.0 -> @firebase/firestore-compat -> @firebase/firestore`). Fix requires `firebase@13.5.0` (or `npm audit fix --force`, evaluated in WP9).

---

## 3. Dead-Code, Markers & Hygiene Report

- **`knip` check:** Blocked in this environment by Windows Application Control policy on `@oxc-parser/binding-win32-x64-msvc/parser.win32-x64-msvc.node` inside the `npx` cache.
- **`ts-prune` unused exports (excluding barrel re-exports in `schemas/`, `csv/`, `publish/`, `artefacts/`):**
  - `src/app/guards.ts:45` — `canPublishDataset`
  - `src/data/adminService.ts:33` — `AdminService` (interface)
  - `src/data/firestoreAdminService.ts:555` — `FirestoreAdminService`
  - `src/data/fallbackChain.ts:3,153` — `FALLBACK_ORDER`, `loadWithFallback`
  - `src/data/types.ts:12,14,29` — `DatasetMeta`, `DatasetStatus`, `ReviewedBy`
  - `src/i18n/index.ts` — `saveLanguagePreference`, `resolveInitialLanguage`, `applyDocumentLanguage`, `default`
  - `src/lib/hours/index.ts:392` — `useOpenStatus`
  - `src/features/user/services/outbox.ts:104` — `getOutboxSnapshot`
  - `src/features/user/DevGallery.tsx:196` — `default`
- **Unreferenced files:**
  - `src/features/user/DevGallery.tsx` (Prompt 4 dev gallery, to remove in WP9)
  - `public/assets/aistudio/Paste_December_09__2026_-_11_48PM_c502e885` (29,117-byte raw AI Studio Prompt 4 text accidentally committed under `public/assets/`, to remove in WP9)
- **Legacy / superseded components to reconcile:**
  - `src/app/layout.tsx` still renders the Prompt 1 legacy `<header>` (`LanguageSwitcher`, `EmergencyBar`, top `<nav>`) and legacy `<footer>` around Prompt 4's `PortalShell` pages.
  - `src/features/user/hooks/useUserT.ts` shims `i18n-additions.json` at runtime until WP1 merges those keys into `src/i18n/locales/*.json`.
  - `src/features/user/services/outbox.ts` holds in-memory feedback/search queues with `TODO P5` markers (WP3 replaces with `DataService`).
  - `src/features/dev/LiveCheck.tsx` (DEV-only `/dev/live/:datasetId`, to evaluate/remove once live wiring is verified in WP2/WP9).
  - `src/features/user/Search.tsx` has `?debug=voice` panel (to remove in WP9).
- **`console.log`, `debugger`, `TODO`, `FIXME`, commented-out code:**
  - `debugger`: **0 occurrences**
  - Commented-out code lines: **0 occurrences**
  - `console.log` in `src/`: **2 occurrences**, both in `src/features/user/services/outbox.ts:70,100`
  - `console.log` in `scripts/`: 7 occurrences (CLI progress output in `bootstrap-owner.ts`, `create-admin.ts`, `export-snapshot.ts`, `seed-firestore.ts`, `validate-data.ts`)
  - `TODO P5`: **2 occurrences**, both in `src/features/user/services/outbox.ts:69,99`
  - `TODO-VERIFY`: 22 references across validation/publish/CSV/admin/tests (`TEST-TODO-VERIFY` in demo data)

---

## 4. Prompt 4 Handoff / Requests Mapping

From `src/features/user/README.md` (Prompt 4 handoff notes):

| Prompt 4 Handoff Item | Resolved In |
|---|---|
| Merge `src/features/user/i18n-additions.json` into `src/i18n/locales/{en,kn,hi,ta,te}.json` and remove shim/additions file | **WP1** |
| Register `/c/:datasetId/more` alias route (lazy-loaded) and remove legacy top header/footer from `src/app/layout.tsx` | **WP1** |
| Self-host Newsreader, Courier Prime, and Indic Noto Serif fonts from `src/styles/fonts.css` (`woff2` subsets, `unicode-range`, `font-display: swap`) for offline PWA | **WP1** |
| Swap `mockAdapter` for Firestore fallback chain in `src/data/provider.tsx` (`live -> cache -> bundled`) | **WP2** |
| Wire `src/features/user/services/outbox.ts` (`TODO P5`) to `dataService.submitFeedback` and `dataService.logSearch` and remove `outbox.ts` | **WP3** |

*(Note: `PROJECT_CONTEXT.md` still states Prompt 4 "follows next", which predates commit `62453a0` where Prompt 4 landed; will be updated to match reality.)*

---

## 5. `public/data` Sizes & Approximate Publish Bundle Sizes

### File Sizes in `public/data`
- `public/data/datasets.json`: `166 B`
- `public/data/README.md`: `1,631 B`
- `public/data/demo/*.json`:
  - `locations.json`: `118,154 B` (~115.4 KB)
  - `situations.json`: `39,828 B` (~38.9 KB)
  - `ambiguity.json`: `22,422 B` (~21.9 KB)
  - `journeys.json`: `17,731 B` (~17.3 KB)
  - `notices.json`: `4,876 B` (~4.8 KB)
  - `overrides.json`: `3,092 B` (~3.0 KB)
  - `emergency.json`: `2,118 B` (~2.1 KB)
  - `config.json`: `628 B`
- `public/data/demo/csv/*.csv`: 9 files, `143,494 B` total (`locations.csv` is `82,178 B`)
- `public/data/sample-college/*.json`: 8 files, `2,846 B` total (`locations.json` is `1,988 B`)
- `public/data/library/*.csv`: 3 files, `45,215 B` total
- `public/data/templates/*.csv`: 9 files, `1,242 B` total

### Approximate Firestore Publish Bundle Document Sizes (`chunkItems`)
| Dataset | Bundle Type | Items | File Size | `LiveBundleDoc` JSON Size | Chunks |
|---|---|---:|---:|---:|---:|
| `demo` | `locations` | 31 | 118,154 B | **99,282 B (~97.0 KB)** | 1 |
| `demo` | `situations` | 29 | 39,828 B | 28,761 B (~28.1 KB) | 1 |
| `demo` | `ambiguity` | 9 | 22,422 B | 17,328 B (~16.9 KB) | 1 |
| `demo` | `journeys` | 4 | 17,731 B | 15,316 B (~15.0 KB) | 1 |
| `demo` | `notices` | 4 | 4,876 B | 4,639 B (~4.5 KB) | 1 |
| `demo` | `overrides` | 3 | 3,092 B | 2,964 B (~2.9 KB) | 1 |
| `demo` | `emergency` | 4 | 2,118 B | 1,904 B (~1.9 KB) | 1 |
| `sample-college` | `locations` | 2 | 1,988 B | 1,479 B (~1.4 KB) | 1 |
| `sample-college` | all others | 0–1 | 4–367 B | 176–378 B | 1 |

All bundles are far below the 800 KB chunking threshold (and 1 MiB Firestore document limit). Category-based chunking for `locations` (`<type>__2`, etc.) is already implemented in `src/lib/publish/chunker.ts`.
