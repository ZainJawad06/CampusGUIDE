# Test Results & Verification Matrix (`TEST_RESULTS.md`)

**Branch:** `prompt-5`  
**Audit Date:** 2026-12-10  
**Environment:** Windows 11, Node `v26.13.1`, Vitest `v5.1.2` (`jsdom`), Lighthouse `13.8.0`. Java/JDK is **not installed** in this workspace (`JAVA_NOT_FOUND`), so Firebase Emulator-dependent suites (`test:rules`, `test:integration`) could not run here.

## 1. Automated & Plan Section 11.1 Checklist

| # | Plan Check / Requirement | Status | Evidence / Observed Result |
| --- | --- | --- | --- |
| 1 | `npm run format:check` | **PASS** | Exited `0`; all matched files use Prettier code style. |
| 2 | `npm run lint` (`eslint .`) | **PASS** | Exited `0` with **0 errors and 0 warnings**. |
| 3 | `npx tsc --noEmit` & `npm run build` | **PASS** | Exited `0` (`361` modules transformed, `dist/sw.js` generated with `149` precache entries, 0 source maps). |
| 4 | `npm run check:i18n` | **PASS** | Exited `0`; `165` keys verified across `en`, `kn`, `hi`, `ta`, `te` (`0` missing, `0` unused). |
| 5 | `npm run validate:data` (schema & cross-refs) | **PASS** | Exited `0` for `demo` & `sample-college`. `npm run validate:data -- --strict` intentionally exits `1` flagging placeholder emergency numbers & `TODO-VERIFY` (`tests/validateData.test.ts`). |
| 6 | Unit & Component Suite (`npm test`) | **PASS** | **25 test files, 120 tests passed (0 failed, 0 skipped)**: schemas (7), validateData (3), guards (3), routing (5), language (2), hours (11), search + sanitize (15), completeness (4), publish engine (8), QR sheet (5), CSV suite (22), fallbackChain + Firestore fallback/resilience/codec/online (16), admin guards/editors/logs (7), offline PWA emergency & install prompt (2), axe-core a11y (7). |
| 7 | Offline Fallback Chain (`live -> cache -> bundled`) | **PASS** | Automated via `tests/data/fallbackChain.test.ts` (5), `tests/data/firestoreFallback.test.tsx` (3: missing config/blocked DB fallback, deleted-on-update friendly card not-found), and `tests/data/firestoreAdapterOnline.test.ts` (2: non-boolean `navigator.onLine` in Node 24 emits `'live'`, `navigator.onLine === false` and `offline`/`online` events toggle `'cache'` <-> `'live'`). Live Firestore emulator push without reload: **MANUAL** (no JDK / `.env.local` in this workspace). |
| 8 | Anonymous Feedback & Zero-Result Search Logs | **PASS** (unit/component) / **MANUAL** (emulator/prod) | `tests/data/feedbackAndSearchWiring.test.tsx` (3) & `tests/data/sanitize.test.ts` (3) pass: 30s throttle, honeypot trap, PII stripping, 300/100 char limits. Emulator/live Firestore rule test requires Java (`test:rules`). |
| 9 | Firestore Security Rules (`npm run test:rules`) | **MANUAL-pending** (blocked by env) | Static line-by-line review complete (`firestore.rules`); runtime `firebase emulators:exec` blocked because `java` is not installed on this machine. |
| 10 | Auth + Firestore Integration (`npm run test:integration`) | **MANUAL-pending** (fixed / awaiting Java re-run) | Fixed Node 24 `navigator.onLine === undefined` bug (`isRuntimeOnline()` in `src/data/firestoreAdapter.ts`) that forced `source: 'cache'` in `@vitest-environment node`; needs re-run via `npm run test:integration` on a machine with JDK 21+. |
| 11 | Accessibility (`axe-core` + WCAG AA contrast) | **PASS** | `tests/a11y/axeRoutes.test.tsx` (7/7 tests passed): 0 critical/serious violations across 6 user routes × 5 languages + admin login/dashboard + focus-trap dialogs. Desktop Lighthouse Accessibility = **100**. |
| 12 | Lighthouse Mobile Audit (Local Production Preview) | **PASS** | Measured on `http://127.0.0.1:4173/c/demo` (`lh-after3.json`): Performance **91**, Accessibility **100**, Best Practices **100**, FCP `0.8 s`, LCP `3.5 s`, TBT `0 ms`, CLS `0`, SI `1.0 s`. Deployed public URL audit: **MANUAL-pending** (post-WP12). |
| 13 | Bundle Split Isolation | **PASS** | Inspected `dist/index.html` & `dist/assets/`: visitor entry loads zero `firebase/auth`, zero `admin`, zero `qrcode`, zero `papaparse`, zero `vendor-firestore` preloads, and zero dev admin emails (`DIST_HITS=0`). |
| 14 | Offline Emergency Panel & PWA Install Banner | **PASS** (jsdom) / **MANUAL** (device) | `tests/pwa/offlineEmergency.test.tsx` (2/2 pass). Physical-phone airplane-mode test is **MANUAL**. |
| 15 | Security Headers (`firebase.json`) & Secrets Scan | **PASS** (config) | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, cache headers configured; `dist/` contains 0 `.map` files and 0 secrets. Live deployed HTTP header check is **MANUAL-pending**. |
| 16 | Screen Reader Walkthrough (NVDA / TalkBack / VoiceOver) | **MANUAL-pending** | Exact steps documented in [docs/A11Y_CHECKLIST.md](A11Y_CHECKLIST.md). |
| 17 | Physical QR Print & Two-Phone Low-Light Scan | **MANUAL-pending** | Pending final production domain (`config/app.qrBaseUrl`) and printing `docs/qr-sheet.pdf`. |

---

## 2. Voice Search Browser × Language Matrix (MANUAL)

Web Speech recognition (`SpeechRecognition` / `webkitSpeechRecognition`) cannot be reliably validated in headless jsdom or offline CI because engines depend on OS/browser vendor cloud services (`en-IN`, `kn-IN`, `hi-IN`, `ta-IN`, `te-IN`).

### How to Test Each Cell
1. Open `<deployed-url>/c/demo/search` on the target device/browser over **HTTPS** with a working internet connection.
2. Switch the app language (Home chooser or **More -> Change**) to each language (`en`, `kn`, `hi`, `ta`, `te`).
3. Tap the microphone button inside the search bar (`Start voice search`), allow microphone permission if prompted, and speak a clear phrase:
   - **`en`:** `"Main Library"` or `"I feel dizzy"`
   - **`kn`:** `"ಮುಖ್ಯ ಗ್ರಂಥಾಲಯ"` (Main Library)
   - **`hi`:** `"मुख्य पुस्तकालय"` (Main Library)
   - **`ta`:** `"நூலகம்"` (Library)
   - **`te`:** `"గ్రంథాలయం"` (Library)
4. Record **`PASS`** (accurate transcript + expected result), **`PARTIAL`** (needs retry / falls back cleanly to typed input), or **`UNSUPPORTED`** (no mic icon / browser lacks language pack, no crash).

| Language (`speechLang`) | Chrome Android | Chrome Desktop | Safari iOS | Notes |
| --- | --- | --- | --- | --- |
| **English (`en-IN`)** | _MANUAL_ | _MANUAL_ | _MANUAL_ | |
| **Kannada (`kn-IN`)** | _MANUAL_ | _MANUAL_ | _MANUAL_ | Verify Indian-accent / Kannada cloud support |
| **Hindi (`hi-IN`)** | _MANUAL_ | _MANUAL_ | _MANUAL_ | |
| **Tamil (`ta-IN`)** | _MANUAL_ | _MANUAL_ | _MANUAL_ | Expect mixed availability on desktop/iOS |
| **Telugu (`te-IN`)** | _MANUAL_ | _MANUAL_ | _MANUAL_ | Expect mixed availability on desktop/iOS |
