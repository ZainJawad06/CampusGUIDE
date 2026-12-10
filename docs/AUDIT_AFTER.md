# Post-Prompt 5 Final Audit (`AUDIT_AFTER.md`)

**Date:** 2026-12-10  
**Branch:** `prompt-5` (head commit after WP10: `c49d2e0`; WP11–WP13 docs & `--strict` gate verified cleanly)

---

## 1. Before vs After Comparison (WP0 -> WP13)

| Metric | Before (WP0 Baseline `62453a0`) | After (Prompt 5 Final) | Notes |
| --- | --- | --- | --- |
| **Visitor Entry JS Bundle** | `1,558.46 kB` (`451.56 kB` gzip) monolithic | `index`: `56.82 kB` (`15.98 kB` gzip); `vendor-react`: `225.75 kB` (`73.61 kB` gzip); `vendor-i18n` + `i18n`: `120.01 kB` (`35.27 kB` gzip); `vendor-zod`: `93.12 kB` (`26.30 kB` gzip) | Admin portal, `firebase/auth`, `vendor-firestore`, `fuse.js`, `qrcode`, `papaparse` split out of `dist/index.html` entry |
| **Entry CSS** | `78.09 kB` (`13.60 kB` gzip) | `60.67 kB` (`11.94 kB` gzip) | Plus 4 lazy Indic font CSS chunks (`1.39–1.80 kB` each) loaded on demand |
| **Self-Hosted Font Files (`dist/assets`)** | `136` `.woff`/`.woff2` files + external Google Fonts `@import` (not offline) | `33` `.woff2` files (zero external `@import`; Latin + lazy `kn`/`hi`/`ta`/`te`) | Fully offline-capable |
| **Lighthouse Mobile (Local Preview)** | Perf `81`, A11y `100`, Best Practices `100` (FCP `0.8 s`, LCP `4.8 s`, TBT `150 ms`) | **Perf `91`, A11y `100`, Best Practices `100`** (FCP `0.8 s`, **LCP `3.5 s`**, **TBT `0 ms`**) | Unused JS reduced from `347 KiB` to `33 KiB` |
| **ESLint (`npm run lint`)** | `0` errors, `3` warnings | **`0` errors, `0` warnings** | Fixed `CategoryThumb` & `PortalShell` fast-refresh splits |
| **Typecheck (`npx tsc --noEmit`)** | `0` errors | **`0` errors** | Strict TypeScript + `noUncheckedIndexedAccess` |
| **Unit / Component Tests (`npm test`)** | `17` files, `74` tests | **`24` files, `118` tests** | Added hours (11), search (12), fallback (3), feedback/searchLog (3), offline PWA (2), axe-core (7), resilience (4), strict data (1) |
| **Production Dependencies** | `18` | `22` | Added 6 self-hosted Newsreader/Courier/Noto Serif packages (`@fontsource/*`); removed unused `react-hook-form` & `@hookform/resolvers` |
| **Dev Dependencies** | `25` | `28` | Added `vite-plugin-pwa`, `axe-core`, and `@rollup/wasm-node` Windows WDAC override |
| **Repo Source + Test Files** | `172` (`src/`) + `23` (`tests/`) | `183` (`src/`) + `28` (`tests/`) | Net delta across `src/`, `tests/`, `scripts/`, `public/data/`: `152` files changed (`+6,109 / -3,177`) including deleted `DevGallery.tsx`, `LiveCheck.tsx`, `outbox.ts`, `i18n-additions.json`, `public/assets/aistudio/` |
| **`console.log` / `debugger` / `TODO P5` in `src/`** | `2` `console.log`, `2` `TODO P5` | **`0` `console.log`, `0` `debugger`, `0` `TODO P5`** | Only dev-gated `console.error`/`warn` inside ErrorBoundary & PWA registration failure handler |
| **Bundled Data Validation** | `validate:data` (basic schema) | `validate:data` (`0`) + `validate:data -- --strict` (release gate) + `check:i18n` (`165` keys, `0` missing/unused) | `--strict` catches placeholder emergency numbers & `TODO-VERIFY` before release |

---

## 2. Final Verification Command Outputs

- `npm run format:check`: **PASS** (exit `0`).
- `npm run lint`: **PASS** (exit `0`, `0` errors, `0` warnings).
- `npm run build` (`tsc --noEmit && vite build`): **PASS** (exit `0`, `361` modules, `dist/sw.js` `149` entries / `3025.68 KiB`, `0` `.map` files).
- `npm test`: **PASS** (exit `0`, `24` files / `118` tests passed in `17.16s`).
- `npm run validate:data`: **PASS** (exit `0` for `demo` & `sample-college`).
- `npm run validate:data -- --strict`: **Expected FAIL (`exit 1`)** until real emergency numbers, supervisor phone, non-placeholder `qrBaseUrl`, and removal of `TEST-TODO-VERIFY` are supplied (WP11 gate).
- `npm run check:i18n`: **PASS** (exit `0`, `165` keys verified across `en`, `kn`, `hi`, `ta`, `te`).
- `npx madge --circular src`: **PASS** (`No circular dependency found!`).

---

## 3. Remaining Production Audit Advisories (`npm audit --omit=dev`)

- **4 high-severity vulnerabilities** in `@grpc/grpc-js <=1.13.5` pulled transitively via Node/compat paths inside `firebase@13.4.0` (`@firebase/firestore-compat -> @firebase/firestore`). `@grpc/grpc-js` is not executed in the browser SPA bundle; remediating requires bumping `firebase` to `13.5.0+` (`npm audit fix --force`, outside pinned dependency range).
