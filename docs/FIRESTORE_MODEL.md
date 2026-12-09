# Firestore Data Model & Security Architecture

CampusGuide uses a multi-dataset isolated Firestore model on the Firebase Spark free tier (no Cloud Functions).

## Collection Hierarchy

### Root Collections

1. **`admins/{uid}`** (Identity record only; dataset permissions live in `members`)
   - `name`: `string`
   - `email`: `string`
   - `active`: `boolean` (if `false`, locked out of all admin operations)
   - `isPlatformOwner`: `boolean`
   - `createdAt`: `timestamp`
   - `createdBy`: `string` (`uid` or `"bootstrap"`)

2. **`datasets/{datasetId}`** (Public read; Platform Owner write)
   - `id`: `string` (`^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$`, immutable after creation, excludes reserved words: `admin, c, l, api, platform, assets, data, static`)
   - `name`: `L10n` (`{ en, kn?, hi?, ta?, te? }`)
   - `isDemo`: `boolean`
   - `status`: `"draft" | "active"`
   - `archived`: `boolean` (optional; archived datasets also stay `status: "draft"`)
   - `languages`: `LanguageCode[]` (must include `"en"`)
   - `defaultLanguage`: `LanguageCode`
   - `timezone`: `string` (default `"Asia/Kolkata"`)
   - `supervisor`: `{ name, role, email, phone }`
   - `qrBaseUrl`: `string` (URL)
   - `createdAt`: `timestamp`
   - `createdBy`: `string`

### Per-Dataset Subcollections (`datasets/{datasetId}/...`)

3. **`config/app`** (Live published config; public read; Supervisor write via Publish only)
   - Matches `DatasetConfigSchema` (`id`, `name`, `isDemo`, `status`, `languages`, `defaultLanguage`, `timezone`, `supervisor`, `qrBaseUrl`).

4. **`draft_config/app`** (Draft config; editors+ read/write)
   - Editable copy of `DatasetConfig` plus `updatedAt` / `updatedBy`.

5. **`live_bundles/{type}`** (Published content bundles; public read; Supervisor write via Publish only)
   - `type` is one of: `locations`, `journeys`, `situations`, `ambiguity`, `notices`, `emergency`, `overrides`.
   - Primary document (`<type>`):
     - `datasetId`: `string`
     - `type`: `string`
     - `version`: `number` (integer >= 1, strictly increasing)
     - `schemaVersion`: `number` (`1`)
     - `publishedAt`: `timestamp` (Firestore server timestamp at top level)
     - `publishedBy`: `{ uid: string, name: string }`
     - `count`: `number` (total items across all chunks)
     - `items`: `object[]`
     - `parts?`: `string[]` (present when chunked, e.g. `["locations", "locations__2"]`)
   - **Chunking rule**: If `JSON.stringify(items)` exceeds **800 KB (UTF-8 bytes)**, items are split into chunk docs (`<type>__2`, `<type>__3`, ...; `locations` split by `category`, others by item count). Every chunk shares the exact same `version`, `datasetId`, `type`, `schemaVersion`, `publishedAt`, and `publishedBy`. The client adapter merges `parts` in order and rejects mismatched chunk versions.

6. **Draft Content Collections** (`editors+` read/write; `docId == id` except `draft_journeys/{role}`)
   - `draft_locations/{id}`
   - `draft_journeys/{role}` (`role` is `student | parent | visitor | applicant`)
   - `draft_situations/{id}`
   - `draft_ambiguity/{id}`
   - `draft_notices/{id}`
   - `draft_emergency/{id}`
   - `draft_overrides/{id}`
   - Rules enforce: no `verifiedAt` or `verifiedBy` keys on drafts; optional `deleted` must be boolean; `updatedAt` / `updatedBy` used for optimistic concurrency.

7. **`members/{uid}`** (Per-dataset scoped permissions)
   - `{ uid, role: "editor" | "supervisor", name, email, active: boolean, createdAt, createdBy }`
   - Collection-group index on `uid` allows a signed-in admin to list all datasets where they are a member.

8. **`feedback/{autoId}`** (Public create; editors+ read & update `status` only; Supervisors delete)
   - Public create requires exact keys: `{ type, locationId?, lang, message (1..300), status: "new", createdAt: request.time }`.

9. **`search_log/{autoId}`** (Public create; editors+ read & delete; no updates)
   - Public create requires exact keys: `{ query (1..100), lang, createdAt: request.time, count: 1 }`.

10. **`publish_log/{autoId}`** (Members read; Supervisor create; immutable)
    - Records per-type versions, item counts, warnings accepted, `publishedBy`, and `publishedAt`.

11. **`wizard/state`** (Editors+ read/write)
    - Stores per-step `"not applicable"` / skipped flags and `lastStep` (completeness % is always computed, never stored).

## Optional Spam Protection: Firebase App Check

To protect public `feedback` and `search_log` writes from automated abuse in production, **Firebase App Check** (reCAPTCHA v3 / Enterprise) can be enabled later in the Firebase Console and enforced on Firestore without changing the schema or rules. It is **not** enabled in Session 3A/3B so local emulators and automated tests work cleanly without CAPTCHA tokens.
