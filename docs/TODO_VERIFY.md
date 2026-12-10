# Unverified Content & Pre-Release Checklist (`TODO_VERIFY.md`)

Generated during WP11 via `npm run validate:data -- --strict` (which exits `1` until every blocking placeholder and `TODO-VERIFY` item below is resolved or deleted for a production campus dataset). See also [docs/data/TODO_VERIFY.csv](./data/TODO_VERIFY.csv).

## 1. Explicit `TODO-VERIFY` Markers (`public/data/`)

| Dataset | File | Record ID | Field | Value / Notes | Owner |
| --- | --- | --- | --- | --- | --- |
| `demo` | `public/data/demo/locations.json` | `TEST-TODO-VERIFY` | `id` | Temporary test record (`TEST-TODO-VERIFY`); delete before live deployment. | Demo Supervisor |
| `demo` | `public/data/demo/locations.json` | `TEST-TODO-VERIFY` | `description.en` | Deliberate test location containing `TODO-VERIFY` to verify admin publish warnings. | Demo Supervisor |
| `demo` | `public/data/demo/locations.json` | `TEST-TODO-VERIFY` | `whereText.en` | `TODO-VERIFY: Temporary test record near Demo Main Gate.` | Demo Supervisor |

## 2. Placeholder Emergency Numbers (MUST BE REPLACED BEFORE REAL DEPLOY)

> **`npm run validate:data -- --strict` FAILS** while any emergency contact phone matches a placeholder pattern (`00000`, `XXXXX`, `< 7` digits) or carries `(Demo)` in the label. Real non-demo datasets also suppress any placeholder / `TODO-VERIFY` phone at runtime via `isVerifiedDisplayPhone()` (`src/data/sanitize.ts`).

| Dataset | File | Record ID | Field | Current Placeholder | Required Input |
| --- | --- | --- | --- | --- | --- |
| `demo` | `public/data/demo/emergency.json` | `EMG-SECURITY` | `phone` | `+91 00000 00901` | Real Campus Security Control Room helpline |
| `demo` | `public/data/demo/emergency.json` | `EMG-MEDICAL` | `phone` | `+91 00000 00902` | Real Campus Medical Room helpline |
| `demo` | `public/data/demo/emergency.json` | `EMG-AMBULANCE` | `phone` / `label` | `+91 00000 00903` (`... (Demo)`) | Real Campus On-Call Ambulance number + remove `(Demo)` suffix |
| `demo` | `public/data/demo/emergency.json` | `EMG-ANTI-RAGGING` | `phone` / `label` | `+91 00000 00904` (`... (Demo)`) | Verified Anti-Ragging Helpline (`1800-180-5522` or campus desk) + remove `(Demo)` |
| `sample-college` | `public/data/sample-college/emergency.json` | `ALL` | — | Empty `[]` | Populate confirmed emergency contacts if activated for production |

## 3. Placeholder Supervisor Phones, Location Phones & QR Domains

| Dataset | File | Record ID / Scope | Field | Current Value | Required Input |
| --- | --- | --- | --- | --- | --- |
| `demo` | `public/data/demo/config.json` | `demo` | `supervisor.phone` | `+91 00000 00099` | Real supervisor contact phone |
| `demo` | `public/data/demo/config.json` | `demo` | `qrBaseUrl` | `https://example.invalid/c/demo/l/` | Final Firebase Hosting / custom domain URL |
| `demo` | `public/data/demo/locations.json` | `GATE-MAIN`..`BOOKSTORE` (28 items) | `contacts[].phone` | `+91 00000 00001`..`00028` | Confirmed desk numbers (or remove unverified phone) |
| `demo` | `public/data/demo/locations.json` | `LOST-FOUND` | `contacts` | `[]` | Deliberate empty-contact gap; confirm number or keep empty |
| `demo` | `public/data/demo/locations.json` | `HOSTEL-OFFICE` | `description.ta` | `""` | Native Tamil translation (flagged intentionally for translation audit) |
| `demo` | `public/data/demo/notices.json` | `NOT-ACTIVE-ORIENTATION`, `NOT-ACTIVE-FEE-LUNCH` | `startAt` / `endAt` | `2026-12-08` to `2026-12-10` | Update notice window before live presentation after Dec 2026 |
| `sample-college` | `public/data/sample-college/config.json` | `sample-college` | `supervisor.phone` / `qrBaseUrl` | `+91-00000-11111` / `https://campusguide.example.invalid/c/sample-college/l/` | Real supervisor phone & final domain |
| `sample-college` | `public/data/sample-college/locations.json` | `GATE-MAIN`, `ADMIN-BLOCK` | `contacts[].phone` | `+91-00000-11112`, `+91-00000-11113` | Confirmed gate/reception phone numbers |

## 4. Bundled JSON & Bundle Size Check (1 MiB Firestore Limit)

All bundled JSON files in `public/data/` are far below the ~800 KB target and 1 MiB Firestore document limit (no chunking required for `demo` or `sample-college`):

| File | Bytes | KB | Under 800 KB Target? |
| --- | ---: | ---: | --- |
| `public/data/demo/locations.json` | 118,154 | 115.4 | Yes |
| `public/data/demo/situations.json` | 39,828 | 38.9 | Yes |
| `public/data/demo/ambiguity.json` | 22,422 | 21.9 | Yes |
| `public/data/demo/journeys.json` | 17,731 | 17.3 | Yes |
| `public/data/demo/notices.json` | 4,876 | 4.8 | Yes |
| `public/data/demo/overrides.json` | 3,092 | 3.0 | Yes |
| `public/data/demo/emergency.json` | 2,118 | 2.1 | Yes |
| `public/data/demo/config.json` | 628 | 0.6 | Yes |
| `public/data/sample-college/*` | 4 – 1,988 | < 2.0 | Yes |
| `public/data/datasets.json` | 166 | 0.2 | Yes |
