# Privacy & Security Summary (WP10)

## Visitor Privacy Statement (Report Section)

CampusGuide is built for zero-account visitor access and collects no personal data, behavioral analytics, cookies, or third-party tracking SDKs. Visitor language choices and first-day checklist ticks (`localStorage` keys `cg:lang` and `cg:checklist:*`) stay exclusively on the user's device and are never transmitted to any server. When a visitor voluntarily submits feedback about a card or timing, only the report type, optional location ID, language code, free-text note (capped at 300 characters with a reminder not to enter personal details), status (`new`), and server timestamp are stored anonymously, throttled client-side to one report every 30 seconds. Similarly, searches returning zero results are sanitized before logging (`sanitizeForLog` strips email-like and phone-like strings and caps text at 100 characters), storing no device, IP, or user identifiers. All campus directory and emergency data comes from public read-only bundles (`live_bundles/*`, `config/app`) cached locally via IndexedDB and Service Worker precaching so visitors can browse and call emergency numbers offline without network dependencies.

## Data Minimisation & Storage Boundaries

| Data | Stored Where | Personal Identifiers | Who Can Read |
| --- | --- | --- | --- |
| Language preference (`cg:lang`) | Browser `localStorage` | None (stays on device) | Device only |
| Checklist progress (`cg:checklist:*`, packed docs, role) | Browser `localStorage` | None (stays on device) | Device only |
| Emergency offline cache (`cg:emergency:*`) | Browser `localStorage` & app shell | None | Device only |
| Anonymous feedback (`/datasets/{ds}/feedback/*`) | Cloud Firestore | None (`type`, optional `locationId`, `lang`, 1–300 char `message`, `status`, server `createdAt`) | Active dataset admins only (`isEditorOrAbove`) |
| Zero-result search log (`/datasets/{ds}/search_log/*`) | Cloud Firestore | None (`sanitizeForLog` strips emails & phones, <= 100 chars, `count == 1`) | Active dataset admins only (`isEditorOrAbove`) |
| Admin profiles (`/admins/{uid}`, `/datasets/{ds}/members/{uid}`) | Cloud Firestore | Admin name/email (authenticated staff only) | Self / Supervisor / Platform Owner |

## `firestore.rules` Review Against Plan Section 7.1

Verified line-by-line in [firestore.rules](../firestore.rules):
- **Public bundles & config (`datasets/{ds}`, `datasets/{ds}/config/{docId}`, `datasets/{ds}/live_bundles/{bundleId}`):** Public `read: if true`; writes strictly restricted to Supervisor / Platform Owner (`isSupervisor(ds)` / `isPlatformOwner()`), with server `request.time` and monotonically increasing `version` enforced on `live_bundles`. Config `delete` is explicitly denied (`allow delete: if false`).
- **Draft collections (`draft_locations`, `draft_journeys`, `draft_situations`, `draft_ambiguity`, `draft_notices`, `draft_emergency`, `draft_overrides`):** Read/create/update strictly gated by `isEditorOrAbove(ds)` (`isActiveAdmin()` + active membership). `isValidDraftPayload` forbids client-forged `verifiedAt` / `verifiedBy` metadata; hard `delete` is restricted to Supervisors (`isSupervisor(ds)`).
- **Admins & memberships (`admins/{uid}`, `datasets/{ds}/members/{uid}`, collection-group `members`):** Users can read only their own profile (`request.auth.uid == uid`), inactive admins (`active == false`) fail `isActiveAdmin()`, self-promotion is prevented (Editors cannot update roles/active flags; only Platform Owner / Supervisor within bounds can manage memberships).
- **Feedback & zero-result search logs (`feedback`, `search_log`):** Public `create` validates exact field allowlists (`hasOnly` / `hasAll`), enum values, string lengths (`<= 300` / `<= 100`), `status == 'new'`, `count == 1`, and `createdAt == request.time`. Anonymous read/update/delete is completely denied (`read` requires `isEditorOrAbove(ds)`, `search_log` update is `false`).
- **Catch-all deny:** `match /{document=**} { allow read, write: if false; }`.
- *Note on emulator verification:* `firebase emulators:exec` (`npm run test:rules`) could not run in this environment because Java/JDK (`java -version`) is not installed. See `docs/TEST_RESULTS.md`.

## Hosting Security & Build Hygiene (`firebase.json`)

- **Strict CSP (`Content-Security-Policy`):** Self-hosted JS/CSS/fonts (`default-src 'self'`, `font-src 'self' data:`), allowing only Firebase Hosting/Firestore/Auth/App Check & optional reCAPTCHA endpoints, with `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `frame-ancestors 'self'`.
- **Browser security headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self), camera=(), geolocation=(), payment=(), usb=()`, `X-Frame-Options: SAMEORIGIN`.
- **Cache policy:** Immutable 1-year cache on hashed `/assets/**`; `no-cache, no-store, must-revalidate` on `/index.html`, `/sw.js`, `/workbox-*.js`, `/manifest.webmanifest`; `no-cache` on `/data/**`.
- **Production build hygiene:** No `.map` source maps emitted, no secrets, and dev-only admin presets gated behind `import.meta.env.DEV` (verified 0 occurrences in `dist/`).
