# CampusGuide — Project Context

## Project Goal

**CampusGuide** (constant `APP_NAME` in `src/app/constants.ts`) is a multilingual campus information web app for students, parents, visitors, and applicants. Visitors can look up campus places, see directions and documents to carry, check timings, and reach emergency contacts. All data is curated and approved by the institution—there is no generative AI at runtime.

This repository currently implements **Prompt 1 (Foundation)**, **Prompt 2 (Campus Content & CSV Specs)**, and **Prompt 3 Sessions 3A & 3B (Firebase Backend, Security Rules, Publish Engine, Firestore Adapter, Fallback Chain, Admin Editors/Publish/Inbox, CSV Import/Export, Setup Wizard, Completeness, and Printable QR Sheet)**. Prompt 4 (Search/Hours/Voice) and Prompt 5 (Live Wiring & Visual Polish) follow next.

## Architecture Summary

### Multi-Dataset Isolation

One deployment serves multiple completely isolated datasets under `public/data/<datasetId>/` (`demo`, `sample-college`, listed in `public/data/datasets.json`) and in Firestore under `datasets/{datasetId}/...`. Note: `public/data/library/` holds starter reference CSVs from Prompt 2 and is not a dataset.

- `/` redirects to `/c/${VITE_DEFAULT_DATASET}` (default `demo`).
- `/c/:datasetId` — Campus home (still powered by `mockAdapter` in user portal until Prompt 5).
- `/c/:datasetId/l/:locationId` — QR landing location card (`locationId` normalized to uppercase).
- `/c/:datasetId/checklist/:role?` — First-day checklist (`student`, `parent`, `visitor`, `applicant`).
- `/c/:datasetId/search` — Search page (placeholder; Fuse.js logic arrives in Prompt 4).
- `/c/:datasetId/emergency` — Emergency contacts panel (placeholder).
- `/c/:datasetId/privacy` — Privacy note placeholder.
- `/dev/live/:datasetId` — **DEV-only** live Firestore listener check page (`import.meta.env.DEV` only).
- Datasets with `isDemo: true` display a demo banner on every user route.
- Datasets with `status: "draft"` are rejected from public `DataService` reads.

### Admin Portal & Scoped Roles

- `/admin/login` — Firebase Email/Password sign-in + password reset (`sendPasswordResetEmail`), plus dev-only fake role picker when `!import.meta.env.PROD && VITE_DEV_FAKE_AUTH === 'true'`.
- `/admin` — Scoped dataset picker (collection-group query on `members` where `uid == auth.uid`, or all datasets for Platform Owner) with role badges.
- `/admin/platform/datasets` — Platform Owner only: create/edit/archive datasets (ID immutable after creation).
- `/admin/platform/admins` — Platform Owner only: list admins, register by UID, activate/deactivate globally.
- `/admin/d/:datasetId` — Dataset dashboard (draft counts, pending changes, new feedback count, last publish, warnings) and role-filtered navigation:
  - Editors+: `locations`, `journeys`, `situations`, `ambiguity`, `notices`, `emergency`, `overrides`, `feedback`, `search-log`, `settings` (draft config), `setup` (6-step guided wizard + completeness), `import` (CSV preview + draft commit), `export` (Drafts/Published CSV + zip + review sheets), `qr-sheet` (printable A4 QR posters with placeholder domain guard).
  - Supervisors+: `members` (manage Editors by UID; Platform Owner can manage Supervisors), `publish` (fresh validation, diff summary, `TODO-VERIFY` guard, atomic publish transaction, `publish_log`, `.zip` live snapshot export).

### Firebase Environment Recorded

- **Emulator alias (`default`)**: `demo-campusguide`
- **Production alias (`prod`)**: `campusguide-demo-be450` (Spark plan, Firestore region `asia-south1`, Email/Password Auth + Hosting enabled; Platform Owner `admins/wqfH6KuNlHR1KyDCgvzliIakhcJ3`, secrets kept strictly in gitignored `.env.local`).

Firestore Scoped Role Model (`docs/FIRESTORE_MODEL.md`):

- `admins/{uid}`: identity record `{ name, email, active, isPlatformOwner, createdAt, createdBy }`.
- `datasets/{datasetId}/members/{uid}`: `{ uid, role: "editor" | "supervisor", name, email, active, createdAt, createdBy }`. A user can hold different roles across different datasets.
- `AdminUser` in `src/data/schemas/admin.ts` is preserved for dev fake auth and `tests/guards.test.tsx`.

## Tech Stack & Added Dependencies (Pinned Versions)

- **Node**: v24.x (Node 20+ required); **Java**: JDK 27 (JDK 21+ required for Firestore emulator)
- **React / React DOM**: `18.3.1` | **Vite**: `8.4.2` | **TypeScript**: `6.0.3` (strict + `noUncheckedIndexedAccess`)
- **Tailwind CSS**: `4.3.5` | **React Router DOM**: `7.18.7` | **Zod**: `4.6.7`
- **i18next / react-i18next**: `27.2.11` / `18.0.3` | **Fuse.js**: `7.5.0`
- **Self-hosted Fonts**: `@fontsource/noto-sans` (`5.3.1`), `@fontsource/noto-sans-kannada` (`5.3.1`), `@fontsource/noto-sans-devanagari` (`5.3.2`), `@fontsource/noto-sans-tamil` (`5.3.1`), `@fontsource/noto-sans-telugu` (`5.3.1`)

Dependencies added in Prompt 3 (pinned exact versions > 14 days old):

- `firebase` (`13.4.0`) — Modular Auth and Firestore SDK with persistent multi-tab cache and emulator support.
- `fflate` (`0.7.5`) — Client-side `.zip` generation for live dataset snapshot export.
- `papaparse` (`5.7.1`) + `@types/papaparse` (`5.5.2`) — RFC 4180 CSV parser/serializer (used in Session 3B).
- `qrcode` (`1.5.4`) + `@types/qrcode` (`1.5.6`) — Client-side QR rendering (used in Session 3B).
- `react-hook-form` (`7.92.0`) + `@hookform/resolvers` (`7.0.9`) — Form/schema tooling.
- Dev-only: `@firebase/rules-unit-testing` (`6.0.0`), `firebase-tools` (`15.37.0`), `firebase-admin` (`14.5.1`) (restricted strictly to `scripts/` and `tests/`).

## Folder Map

```text
.
├── .env.example / .env.emulator # Env templates & emulator defaults (no secrets)
├── .firebaserc                  # Default project alias (demo-campusguide)
├── firebase.json                # Hosting SPA rewrite + fixed emulator ports
├── firestore.rules              # Scoped security rules (owner/supervisor/editor/public)
├── firestore.indexes.json       # Composite indexes + members collection-group override
├── docs/
│   ├── ADMIN_GUIDE.md           # Supervisor & Editor operational handbook (3B)
│   ├── SETUP_FIREBASE.md        # Manual Firebase Console & Spark checklist
│   ├── FIRESTORE_MODEL.md       # Collection schema, chunking, App Check note
│   ├── TESTING_P3.md            # Manual offline/fallback/live/CSV/QR browser tests
│   └── data/                    # CSV_FORMAT_SPEC.md, TODO_VERIFY.csv, ROUNDTRIP_REPORT.md, translation reviews
├── public/data/
│   ├── datasets.json            # Index of bundled datasets
│   ├── demo/                    # Fictional 5-language demo dataset + csv/
│   ├── sample-college/          # Minimal English-only dataset
│   ├── library/                 # Starter reference CSVs (not a dataset)
│   └── templates/               # Empty CSV templates
├── scripts/
│   ├── validate-data.ts         # Bundled JSON schema + cross-ref validator
│   ├── firebaseAdminHelper.ts   # Emulator-first Admin SDK init with --prod guard
│   ├── seed-firestore.ts        # Seeds drafts + publishes via shared publish engine
│   ├── bootstrap-owner.ts       # Creates/updates Platform Owner admins/{uid}
│   ├── create-admin.ts          # Creates emulator Auth user + admins + member docs
│   └── export-snapshot.ts       # Exports live Firestore bundles to snapshot-out/<id>/
├── src/
│   ├── app/                     # auth.tsx (Firebase + dev fake), guards.ts, router.tsx, layout.tsx, providers.tsx
│   ├── components/              # Shared UI
│   ├── data/
│   │   ├── schemas/             # Zod schemas + additive AdminRecord / DatasetMember / DatasetMeta fields
│   │   ├── dataService.ts       # Unchanged DataService contract
│   │   ├── adminService.ts      # AdminService contract
│   │   ├── firestoreAdapter.ts  # Live listener + fallback + sanitized public writes
│   │   ├── firestoreAdminService.ts # Draft/member/platform/feedback/search_log/wizard CRUD
│   │   ├── csvImportWriter.ts   # Chunked (<=400) draft-only CSV batch commit
│   │   ├── csvExportLoader.ts   # Drafts / Published loader for CSV & QR exports
│   │   ├── fallbackChain.ts     # Pure live -> cache -> bundled + timeout + chunk merge
│   │   ├── sanitize.ts          # Phone/email stripping, caps, session throttle
│   │   ├── mockAdapter.ts       # Bundled JSON adapter (still wired to user portal)
│   │   └── provider.tsx         # DataProvider hooks
│   ├── features/
│   │   ├── user/                # Untouched user portal (Prompt 4/5 territory)
│   │   ├── dev/LiveCheck.tsx    # DEV-only /dev/live/:datasetId monitor
│   │   └── admin/               # AdminContext, Guards, Platform pages, Members, Editors, Publish, Feedback, SearchLog
│   └── lib/
│       ├── firebase/            # client.ts (SDK + persistent cache + emulators), firestoreCodec.ts
│       ├── publish/             # Pure publish engine (collect, validate, diff, chunk, build, runPublish)
│       ├── completeness/        # Pure computeCompleteness.ts weighted progress + issues
│       ├── qr/                  # qrSheet.ts URL builder, 4-6cm clamp, placeholder guard, qrcode
│       └── csv/                 # Pure CSV parser/serializer/mappers/timingGrammar/preview/reviewSheet
└── tests/
    ├── rules/                   # Firestore security rules emulator tests
    ├── publish/                 # Publish validation, diff, stamping, chunker unit tests
    ├── csv/                     # CSV library, demo round-trip, import preview, export re-import tests
    ├── completeness/            # Completeness scoring and issue-link unit tests
    ├── qr/                      # QR URL builder, domain guard, sizing, QR generation tests
    ├── data/                    # fallbackChain, sanitize, firestoreCodec unit tests
    ├── admin/                   # Admin guards, shared editors, search log, snapshot zip tests
    └── integration/             # Auth + Firestore emulator tests (publish, CSV import, wizard)
```

## Additive Interface & Schema Notes

1. **`DatasetMeta` (`src/data/schemas/bundle.ts`)**: Added optional `publishedAt?: string` and `bundleVersions?: Record<string, number>` so `firestoreAdapter` exposes per-type versions and publish timestamps without breaking existing consumers.
2. **`src/data/schemas/admin.ts`**: Preserved `AdminRoleSchema` and `AdminUserSchema`; additively added `AdminRecordSchema`, `DatasetMemberSchema`, `DatasetMemberRoleSchema`, `RESERVED_DATASET_IDS`, and `isValidNewDatasetId`.
3. **Firestore nested-array codec (`src/lib/firebase/firestoreCodec.ts`)**: Firestore forbids nested arrays (`TimePair[]` inside `Location.timings.weekly` and `Override.hours`). The codec transparently encodes `[["09:00","13:00"]]` <-> `[{ open: "09:00", close: "13:00" }]` at the Firestore boundary while keeping all Zod schemas, JSON files, and UI types unchanged.
4. **Schema-wins conflicts**: Kept `DatasetConfig` field names (`isDemo`, `name`, `status: 'draft' | 'active'`, 3–30 char ID regex) and `Journey` keyed by `role` (no `id` field), handling `draft_journeys/{role}` in `firestore.rules` and `publish`.

## Decisions

1–6. _(From Prompt 1 — unchanged)_ 7. **Dataset folder layout**: Bundled datasets remain at `public/data/<datasetId>/` (matching Prompt 1) rather than `public/data/datasets/<id>/`; `public/data/library/` is ignored by `datasets.json`. 8. **Shared timing grammar placement**: Implemented `src/lib/csv/timingGrammar.ts` so editors (3A) and CSV import/export (3B) share one timing parser/validator without modifying `src/lib/hours/` (reserved for Prompt 4). 9. **Supervisor `admins/{uid}` creation guard**: Supervisors creating a new Editor record pass `createdForDataset: datasetId` on `admins/{uid}` creation so `firestore.rules` can verify caller Supervisor status in a single rule evaluation without needing Cloud Functions.
