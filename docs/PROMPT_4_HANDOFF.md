# Prompt 3 -> Prompt 4 Handoff Guide

**Repository**: `https://github.com/ZainJawad06/CampusGUIDE.git`  
**Completed Branch**: `prompt-3` (Milestone 3A tag: `prompt-3a-done`, Milestone 3B tag: `prompt-3-done`)  
**Prepared Date**: 2026-12-09

---

## 1. How the Prompt 4 Developer Should Start

If `prompt-3` has not yet been merged into `main` on GitHub, **do NOT branch off old `main`** (which only has Prompts 1 and 2). Start your `prompt-4` branch directly from `prompt-3`:

```powershell
git fetch --all --tags
git switch -c prompt-4 origin/prompt-3
```

---

## 2. Read These Files First (Required Context)

1. [`PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md) — Current folder map, architecture, Firebase project info, schema notes, and decisions.
2. [`docs/CampusGuide_Master_Plan.pdf`](./CampusGuide_Master_Plan.pdf) — Master Plan v1.0 (Sections 2, 6, 9, 10, 11, 13; note Prompt 3 overrides listed below).
3. [`docs/data/ROUNDTRIP_REPORT.md`](./data/ROUNDTRIP_REPORT.md) — Demo CSV <-> JSON round-trip report and Prompt 2 normalization notes.
4. [`src/data/dataService.ts`](../src/data/dataService.ts) — Read-only `DataService` contract (and [`src/data/mockAdapter.ts`](../src/data/mockAdapter.ts)).

---

## 3. Strict Rules & File Boundaries for Prompt 4

### Allowed Folders for Prompt 4
- `src/features/user/` (visitor UI: checklist, search, location card, QR landing, emergency panel, privacy note)
- `src/lib/hours/` (live open/closed badge & `Intl.DateTimeFormat` timezone computation + unit tests)
- `src/lib/search/` (Fuse.js + tag/phrase/ambiguity/situation matching + unit tests)
- `src/lib/voice/` (Web Speech API voice button with feature detection)
- `src/components/` & `src/styles/` (shared visitor UI components & styling)
- `tests/` (Prompt 4 unit & UI tests)

### Do NOT Touch (Prompt 3 & Prompt 2 Boundaries)
- **Do NOT edit** `src/features/admin/`, `src/lib/publish/`, `src/lib/csv/`, `src/lib/qr/`, `src/lib/completeness/`, `src/data/firestoreAdapter.ts`, `src/data/firestoreAdminService.ts`, `firestore.rules`, `firestore.indexes.json`, or `scripts/`.
- **Do NOT add Firebase SDK imports or live Firestore calls** inside Prompt 4 user pages — build everything against `DataService` + `mockAdapter` (`public/data/<datasetId>/`). Prompt 5 wires `firestoreAdapter`, offline PWA precaching, and public feedback/search-log writes.
- **Do NOT edit** `public/data/demo/`, `public/data/sample-college/`, or `public/data/library/`.

---

## 4. Key Contracts & Decisions Prompt 4 Must Follow

1. **Dataset-Scoped Routes (overrides older `/l/:id` text in PDF)**:
   - `/` redirects to `/c/${VITE_DEFAULT_DATASET}` (default `demo`).
   - `/c/:datasetId` — Campus home.
   - `/c/:datasetId/l/:locationId` — QR landing location card (`locationId` normalized uppercase).
   - `/c/:datasetId/checklist/:role?` — First-day checklist (`student`, `parent`, `visitor`, `applicant`).
   - `/c/:datasetId/search` — Situation + ambiguity + fuzzy search page.
   - `/c/:datasetId/emergency` — Offline-capable emergency panel.
   - `/c/:datasetId/privacy` — Privacy note.
2. **Dataset Folder Layout**:
   - Bundled datasets live at `public/data/<datasetId>/` and are indexed in `public/data/datasets.json` (NOT `public/data/datasets/<id>/`).
   - `public/data/library/` holds starter reference CSVs from Prompt 2 and is **not** a dataset.
3. **Verified Line Metadata (`DatasetMeta`)**:
   - `DatasetMeta` in `src/data/schemas/bundle.ts` additively includes `publishedAt?: string` and `bundleVersions?: Record<string, number>`.
   - `Location` items include optional `verifiedAt` and `verifiedBy` fields stamped by the Supervisor on Publish, plus optional `reviewedBy` language badges.
4. **Demo Dataset Banner & Fallback Rules**:
   - When `config.isDemo === true`, preserve the demo banner across user routes.
   - Datasets with `status: 'draft'` are rejected from public `DataService` reads.

---

## 5. Prompt 3 Completion & Verification Summary

- **Tag `prompt-3a-done`** (`81f2878`) + **Tag `prompt-3-done`** (`22d88ba`) on branch `prompt-3`:
  - Firebase Auth + Firestore security rules + Publish engine (`validateDrafts`, `diffAgainstLive`, `chunker`, atomic `runPublish`) + `firestoreAdapter` + `fallbackChain` + `sanitize.ts` + DEV-only `/dev/live/:datasetId`.
  - Complete Admin Portal (`/admin/*`): 7 content editors, Settings, Members, Platform Datasets/Admins, Feedback inbox, Search log viewer, Publish UI + snapshot zip export, CSV Import & Export (all 9 CSV files + Excel UTF-8/date/phone hazard detection), 6-step Setup Wizard + completeness calculator (`computeCompleteness`), and printable A4 QR Poster Sheet.
- **Verified Passing on Prompt 3**:
  - `npm run lint`, `npm run typecheck`, `npm run validate:data`, `npm run build`
  - `npm test` (17 test files, 74 tests)
  - `npm run test:rules` (8/8 Firestore security rules emulator tests)
  - `npm run test:integration` (3/3 Auth + Firestore emulator tests: live publish propagation, CSV draft-only import, 100% Setup Wizard completeness)

---

## 6. Left for Prompt 5 (After Prompt 4 Merges)
1. Swap `mockAdapter` for `firestoreAdapter` (`live -> cache -> bundled`) in the user portal.
2. Wire public feedback & zero-result search logging via `submitFeedback` and `logZeroResultSearch`.
3. Configure PWA offline service worker caching for app shell + `/data/<datasetId>/*`.
4. Apply Prompt 4 visual polish across admin views, remove `/dev/live/:datasetId`, set real production `qrBaseUrl` and real verified emergency phone numbers, and export/commit final live fallback snapshots.
