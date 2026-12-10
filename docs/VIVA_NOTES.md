# Viva / Defence Talking Points (`VIVA_NOTES.md`)

Key architectural talking points mapped directly to files in this repository (aligned with Master Plan Section 11.2):

1. **Three-Tier Offline-First Resilience (`live -> cache -> bundled`)**
   - **Files:** [src/data/firestoreAdapter.ts](../src/data/firestoreAdapter.ts), [src/data/fallbackChain.ts](../src/data/fallbackChain.ts), [src/data/mockAdapter.ts](../src/data/mockAdapter.ts), [public/data/demo/](../public/data/demo/)
   - **Point:** Visitors read only 8 bundle documents (`1 config + 7 collection bundles` per session via `onSnapshot`), backed by Firestore IndexedDB multi-tab persistence (`src/lib/firebase/client.ts`) and bundled `public/data/*.json` precached by Workbox (`vite.config.ts`). Blocking Firestore or dropping offline degrades seamlessly to `"Offline copy"` with zero uncaught errors.
2. **Real-Time Live Updates Without Reload**
   - **Files:** [src/lib/publish/runPublish.ts](../src/lib/publish/runPublish.ts), [src/features/admin/PublishPage.tsx](../src/features/admin/PublishPage.tsx), [src/data/provider.tsx](../src/data/provider.tsx)
   - **Point:** Publishing commits an atomic Firestore batch from `draft_*` to `live_bundles/*` with `serverTimestamp()`, stamped `verifiedAt`/`verifiedBy`, and version increment. Active user sessions subscribed via `useDataset()` update in place within seconds.
3. **Emergency Panel Independence & Strict Phone Hygiene**
   - **Files:** [src/app/layout.tsx](../src/app/layout.tsx), [src/features/user/Emergency.tsx](../src/features/user/Emergency.tsx), [src/features/user/services/bundledEmergency.ts](../src/features/user/services/bundledEmergency.ts), [src/data/sanitize.ts](../src/data/sanitize.ts), [scripts/validate-data.ts](../scripts/validate-data.ts)
   - **Point:** `/emergency` bypasses dataset loading gates so numbers appear immediately offline. `isVerifiedDisplayPhone()` prevents unverified/placeholder phones from rendering on non-demo datasets, and `npm run validate:data -- --strict` blocks release builds until emergency numbers are verified.
4. **Zero-Function Spark Security & Visitor Privacy**
   - **Files:** [firestore.rules](../firestore.rules), [firebase.json](../firebase.json), [src/features/user/FeedbackSheet.tsx](../src/features/user/FeedbackSheet.tsx), [src/lib/search/sanitize.ts](../src/lib/search/sanitize.ts), [docs/PRIVACY.md](PRIVACY.md)
   - **Point:** Zero Cloud Functions, zero analytics SDKs, zero visitor logins. `firestore.rules` isolates multi-campus datasets, enforces strict schemas on public create-only `feedback` & `search_log`, blocks Editor publish privileges (`isSupervisor`), and strips emails/phones before logging.
5. **Multilingual Search Engine & Transliterated Queries**
   - **Files:** [src/lib/search/index.ts](../src/lib/search/index.ts), [src/features/user/Search.tsx](../src/features/user/Search.tsx), [src/features/user/hooks/useVoiceSearch.ts](../src/features/user/hooks/useVoiceSearch.ts)
   - **Point:** Weighted Fuse.js + exact normalized index over Unicode NFC across `en`, `kn`, `hi`, `ta`, `te`, plus `altNames.roman`, urgent situation prioritization (`"I feel dizzy"`), and disambiguation groups (`"lab"`, `"gate"`).
6. **Code Splitting & Web Performance (`91` Lighthouse Mobile Score)**
   - **Files:** [src/app/lazyRoutes.tsx](../src/app/lazyRoutes.tsx), [src/lib/firebase/env.ts](../src/lib/firebase/env.ts), [vite.config.ts](../vite.config.ts), [src/lib/hours/index.ts](../src/lib/hours/index.ts)
   - **Point:** Splitting environment helpers out of `client.ts` and dynamic-loading `firebase/auth`, `firestoreAdapter`, Admin Portal, `qrcode`, `papaparse`, and Indic `woff2` font CSS lowered unused JS by 314 KiB and brought TBT to `0 ms`.
7. **Deterministic Open/Closed Timings Without Server Cron**
   - **Files:** [src/lib/hours/index.ts](../src/lib/hours/index.ts), [src/lib/hours/hours.test.ts](../src/lib/hours/hours.test.ts)
   - **Point:** Pure timezone-aware evaluation handles weekly windows, lunch breaks, overnight ranges, 24x7 spots, and date overrides on a single shared visibility-pausing 30s ticker (`useCampusNow()`).
8. **Shared "Paper & Ink" Design System & WCAG 2.1 AA Accessibility**
   - **Files:** [src/styles/theme.css](../src/styles/theme.css), [src/styles/components.css](../src/styles/components.css), [src/lib/a11y/useDialogFocusTrap.ts](../src/lib/a11y/useDialogFocusTrap.ts), [tests/a11y/axeRoutes.test.tsx](../tests/a11y/axeRoutes.test.tsx)
   - **Point:** Unified visual tokens across Visitor & Admin portals, >= 44px touch targets, Escape/Tab focus trapping, ARIA live announcements, and `0` critical/serious `axe-core` violations across all 5 languages.
