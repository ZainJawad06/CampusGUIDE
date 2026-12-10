# Performance & Optimization Report (WP7)

Measured with Lighthouse (`13.8.0`, mobile preset) against the local production preview (`npx vite preview --port 4173`) on `/c/demo`.

## Lighthouse Mobile Results (Before vs After WP7)

| Metric / Category | Before WP7 | After WP7 | Delta | Target |
| --- | --- | --- | --- | --- |
| Performance score | **81** | **91** | **+10** | >= 90 |
| Accessibility score | **100** | **100** | — | >= 95 |
| Best Practices score | **100** | **100** | — | >= 95 |
| First Contentful Paint (FCP) | 0.8 s | 0.8 s | — | — |
| Largest Contentful Paint (LCP) | 4.8 s | 3.5 s | -1.3 s | — |
| Total Blocking Time (TBT) | 150 ms | 0 ms | -150 ms | — |
| Cumulative Layout Shift (CLS) | 0 | 0 | — | — |
| Speed Index (SI) | 1.0 s | 1.0 s | — | — |
| Unused JavaScript estimate | 347 KiB | 33 KiB | -314 KiB | — |

Note: Lighthouse `13.8.0` removed the standalone `pwa` audit category; PWA installability (`manifest.webmanifest`, 192px/512px/maskable icons, `display: standalone`) and offline Workbox precaching (`dist/sw.js`, 149 precached entries / 3025.68 KiB) were verified directly in the production build. Re-audit the live deployed URL in WP12.

## Optimizations Implemented

1. **Isolated Visitor Entry from Firebase Auth & Admin Code**
   - Split Firebase environment helpers (`hasFirebaseConfig`, `isEmulatorMode`, `resolveFirebaseOptions`) into `src/lib/firebase/env.ts` so `src/app/auth.tsx` and `src/data/provider.tsx` do not statically pull `firebase/app`, `firebase/firestore`, or `firebase/auth` into `dist/index.html`.
   - Split `getFirebaseAuth()` into `src/lib/firebase/authClient.ts` and dynamically loaded `firebase/auth` + `createFirestoreAdminService` inside `src/app/auth.tsx` only when `/admin` authentication state is needed.
   - Changed `resolveDefaultDataService()` in `src/data/provider.tsx` to wrap `firestoreAdapter` behind a lazy `import('./firestoreAdapter')` loader, preventing `vendor-firestore` (584.18 kB raw / 174.86 kB gzip) from being preloaded in `dist/index.html` when Firebase is not needed on boot.
2. **Route-Level Code Splitting & Home Waterfall Removal**
   - Centralized all user and admin route lazy imports in `src/app/lazyRoutes.tsx` with React `<Suspense>` fallback.
   - Added concurrent prefetching of `HomePage` in `UserLayout` (`src/app/layout.tsx`) while dataset JSON loads, eliminating the extra sequential round-trip waterfall on slow 4G connections.
   - Kept `fuse.js` inside `SearchPage` (`42.79 kB` raw / `14.87 kB` gzip) and `qrcode` inside `QrSheetPage` (`33.01 kB` raw / `12.05 kB` gzip), outside the visitor entry chunk.
3. **Font & SVG Optimization**
   - Added a Vite post-HTML transform (`preloadCriticalLatinFonts()` in `vite.config.ts`) that injects `<link rel="preload" as="font">` strictly for `newsreader-latin-400-normal` (`22.48 kB`) and `courier-prime-latin-400-normal` (`18.64 kB`).
   - Kept Indic `.woff2` font packs (`fonts-{kn,hi,ta,te}.css`) lazy-loaded via dynamic CSS imports in `src/i18n/index.ts` only when that language is activated.
   - Confirmed shared SVG gradients/textures live once in `<ArtefactDefs />` inside `PortalShell` rather than duplicated per icon instance.
4. **Runtime Efficiency**
   - Replaced per-component 30-second timers with a single shared visibility-pausing ticker (`useCampusNow()` in `src/lib/hours/index.ts`) shared across `Home`, `LocationCard`, `Checklist`, and `Search`, pausing automatically when `document.visibilityState !== 'visible'`.
   - Keyed the `Fuse` search index in `src/features/user/SearchPage.tsx` on `dataset.config.id`, `dataset.config.version`, and collection lengths so keystrokes never rebuild the index.
   - Verified Firestore `onSnapshot` subscriptions clean up cleanly via `unsubscribe()` in `useDataset` (`src/data/provider.tsx`) and `subscribeDataset` (`src/data/firestoreAdapter.ts`).

## Key Production Chunk Sizes (`vite build`)

| Chunk / Asset | Raw Size | Gzip Size | Loaded on Visitor `/`? |
| --- | --- | --- | --- |
| `index-*.js` (app shell/entry) | 56.82 kB | 15.98 kB | Yes |
| `index-*.css` (Tailwind + Paper & Ink) | 60.73 kB | 11.95 kB | Yes |
| `vendor-react-*.js` (`react`, `react-dom`, `react-router`) | 225.75 kB | 73.61 kB | Yes |
| `vendor-zod-*.js` (`zod`) | 93.12 kB | 26.30 kB | Yes (runtime bundle schema safety) |
| `vendor-i18n-*.js` (`i18next`, `react-i18next`) | 62.17 kB | 20.47 kB | Yes |
| `i18n-*.js` (bundled JSON translations) | 57.84 kB | 14.80 kB | Yes |
| `HomePage-*.js` | 11.02 kB | 4.08 kB | Yes (on `/`) |
| `SearchPage-*.js` (includes `fuse.js`) | 42.79 kB | 14.87 kB | Only on `/search` |
| `QrSheetPage-*.js` (includes `qrcode`) | 33.01 kB | 12.05 kB | Admin QR route only |
| `csv-*.js` (`papaparse`) | 58.50 kB | 17.86 kB | Admin CSV import/export only |
| `vendor-firestore-*.js` (`firebase/firestore`) | 584.18 kB | 174.86 kB | Lazy when `VITE_DATA_SOURCE=firebase` or Admin |
| `index.esm-*.js` (`firebase/auth`) | 128.19 kB | 36.51 kB | Admin routes only |

## Dependency Evaluation

Heavy runtime dependencies were evaluated against native alternatives:
- `fuse.js` (~14 kB inside `SearchPage` chunk): kept for weighted fuzzy + typo-tolerant multilingual/transliterated campus search, isolated strictly to `/search`.
- `zod`: kept (`26.30 kB` gzip) for runtime validation of Firestore/cached bundles and admin form/publish invariants (WP8 resilience).
- `qrcode` & `papaparse`: isolated strictly inside lazy Admin chunks (`QrSheetPage`, `CsvImportPage`, `CsvExportPage`).
- Unused packages (`react-hook-form`, `@hookform/resolvers`) flagged in `docs/AUDIT_BEFORE.md` are scheduled for removal in WP9.
