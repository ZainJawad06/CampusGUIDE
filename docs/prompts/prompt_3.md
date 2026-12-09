**MASTER PROMPT 3 - DATABASE, BACKEND, AUTHENTICATION AND ADMIN PORTAL**



=== 1. HOW TO WORK ===

You are a senior full-stack engineer working inside the real repo. This is a big job split into SESSION 3A (backend, security, publishing, basic editors) and SESSION 3B (CSV import/export, setup wizard, QR sheet). Work in the milestones listed in sections 13 and 14.

\- Before writing code: read everything in section 3, then post a PLAN (milestones, files you will create or change, risks, questions). Wait for my "approved". Ask at most 5 questions, only blocking ones. For everything else, state your assumption and proceed.

\- After each milestone: run the relevant tests/lint/typecheck in the terminal, fix failures, then write "MILESTONE <id> DONE" with the exact commands you ran and their results. Never write "passes" or "works" for something you did not run. If you cannot run something (no Java for the emulator, no browser), say so and tell me the exact manual step.

\- Stop at the end of 3A ("SESSION 3A DONE"), commit, tag, update PROJECT\_CONTEXT.md, and wait for my "continue" before starting 3B.

\- Commit after every milestone with a clear message. Do not rewrite history.

\- Never run commands against the production Firebase project unless PRODUCTION\_COMMANDS is ALLOWED\_ONLY\_WHEN\_I\_SAY\_SO and I have explicitly told you to in that message. Default target is always the local emulators. Never commit secrets, service-account keys or .env.local.

\- Do not spend effort on visual polish. The admin portal must be functional, clear and consistent, using the shared components and design tokens from Prompt 1. Polish is Prompt 5.

\- If the plan or this prompt conflicts with the code or schemas from Prompts 1 and 2, the SCHEMAS WIN on field names, enums and id patterns. Report every conflict in your final report. Do not silently choose.



=== 2. CONTEXT AND WHAT CHANGED FROM MASTER PLAN v1.0 ===

CampusGuide is a multilingual (en, kn, hi, ta, te) campus information app with NO runtime AI. Everything shown to the public is entered by the college and approved by a Supervisor (Publish). Two portals share one React + Vite + TypeScript app: the public user portal and the admin portal at /admin/\*. Backend is Firebase (Auth email/password, Firestore, Hosting) on the free Spark plan with NO Cloud Functions.



These changes override the PDF wherever they conflict:

1\. MULTI-DATASET. Everything is scoped by datasetId: a DEMO dataset (fictional college, demo flag) plus real college datasets, fully isolated. Each dataset has its own settings (name, demo flag, languages, time zone). Every route and every data call carries datasetId. User QR URL pattern is now /c/<datasetId>/l/<LOCATION-ID> (the PDF's /l/<ID> is obsolete).

2\. SCOPED ROLES. Platform Owner (manages datasets and everything), Supervisor and Editor (limited to specific datasets). A person can be Supervisor in one dataset and Editor in another.

3\. CSV. The admin portal gets a browser-side CSV import (validated against the same zod schemas, row-level errors, update/skip for existing ids, lands in DRAFTS only), a CSV export, and downloadable templates. The CSV format is defined by docs/data/CSV\_FORMAT\_SPEC.md from Prompt 2.

4\. SETUP WIZARD. A guided step-by-step front end over the same editors: College and supervisor details, Locations (one at a time, card-style), Emergency contacts, Holidays and exam days, First-day checklists, Situations and ambiguous words. It shows "Setup N% complete" and a completeness check ("12 locations have no Tamil name"). Everything it saves goes into drafts.

5\. PROMPT 3 IS SPLIT: 3A = backend, auth, rules, publish, basic editors. 3B = CSV import/export, wizard, QR sheet.

6\. PUBLISH MUST BLOCK any field that still contains the marker TODO-VERIFY (details in section 9).

7\. A round-trip test (CSV -> JSON and JSON -> CSV) must pass on the demo dataset (section 12).

8\. Language of the admin interface: English only. Content editing is in all languages of the dataset.



=== 3. READ FIRST (all of it) ===

\- CampusGuide\_Master\_Plan.pdf (Sections 2, 4, 5, 6.7, 7, 9, 10, 11)

\- PROJECT\_CONTEXT.md (current state, folder map, dataset ids, decisions)

\- src/data: zod schemas, types, dataService.ts (the CONTRACT), mockAdapter.ts, fallbackChain.ts stub. Do not change the dataService interface except additively; every change must be recorded in PROJECT\_CONTEXT.md and the final report.

\- public/data/datasets/\*: demo dataset, the two tiny sample datasets, and the real dataset if present (including their csv/ folders)

\- public/data/templates/\*.template.csv, docs/data/CSV\_FORMAT\_SPEC.md, docs/data/AUDIT.md, docs/data/TODO\_VERIFY.csv

\- The Section 12 answers from the team, if provided

If anything is missing, name it and stop. Do not guess.



=== 4. HARD RULES AND FILE BOUNDARIES ===

You may create or change:

&#x20; src/data/ (adapters, additive interface changes, sanitize helpers), src/lib/firebase/, src/lib/publish/, src/lib/csv/, src/lib/qr/, src/lib/completeness/,

&#x20; src/features/admin/, src/features/dev/ (temporary check page, DEV builds only),

&#x20; src/app/ (admin routes, providers, auth context; do not change user routes or layout),

&#x20; src/components/ (only ADD shared components; do not restyle existing ones),

&#x20; scripts/, tests/, firebase.json, .firebaserc, firestore.rules, firestore.indexes.json,

&#x20; .env.example, package.json (dependencies and scripts), docs/, README.md, PROJECT\_CONTEXT.md.

You must NOT change: src/features/user/, src/lib/hours/, src/lib/search/, src/lib/voice/ (Prompt 4 territory), existing design tokens and styles, or the content of public/data/datasets/\*\* (Prompt 2 data is authoritative; if it fails validation or round-trip, REPORT it with file/id/field and propose a fix; do not edit it unless I approve).

\- No Cloud Functions. No paid Firebase features. No external services. Nothing at runtime generates content with AI.

\- Dependencies: keep them few and mainstream. Expected: firebase (modular SDK), papaparse, fflate, qrcode, react-hook-form + zod resolver (or equivalent), @firebase/rules-unit-testing, firebase-tools and firebase-admin and tsx as DEV dependencies only. firebase-admin must never be imported by anything under src/. Pin exact versions, avoid versions published in the last 14 days, and list every added dependency with its reason in PROJECT\_CONTEXT.md.

\- Client code must treat Firestore rules as the real security boundary. UI hiding of buttons is convenience only.



=== 5. MANUAL STEPS FOR ME (you cannot do these; write them as an exact numbered checklist in docs/SETUP\_FIREBASE.md, then remind me at the right time) ===

1\. Install prerequisites: Node (version from the repo), Java (JDK 21 or the version the Firestore emulator currently requires; check), Firebase CLI (npm dependency, run with npx).

2\. Create the Firebase project (Spark plan). Register a web app; copy the config into .env.local (template in .env.example).

3\. Enable Authentication > Email/Password. Create Firestore in production mode in the chosen region. Enable Hosting.

4\. firebase login; set the project alias in .firebaserc.

5\. In the Authentication console, create the Platform Owner user; copy the UID.

6\. Create the admins/{uid} document for the owner: either with `npm run bootstrap:owner -- --uid <UID> --name "<name>" --email "<email>"` (script you write; needs credentials, only when production commands are allowed) or by hand in the console with the exact fields you list.

7\. Later accounts (Supervisors, Editors): created in the Authentication console, then added in the admin portal by UID (section 10).

8\. Check current Firebase Spark limits in the console before launch; the PDF says roughly 50,000 reads/day, verify.

Where the emulators are enough (everything in 3A and 3B), I will not need the real project until the end of 3A. Make the repo fully testable on emulators.



=== 6. FIRESTORE MODEL (implement exactly; if Prompt 1's PROJECT\_CONTEXT.md already fixed a different admin model, follow it and report) ===

Root: admins/{uid}

&#x20;   name, email, active (bool), isPlatformOwner (bool), createdAt, createdBy

&#x20;   Identity record only. Powers within a dataset come from members.

datasets/{datasetId}                    DATASET SETTINGS (public read; Platform Owner write)

&#x20;   follow dataset.json schema: name, demo, languages\[], timezone, plus status ("active"|"archived"), createdAt, createdBy.

&#x20;   datasetId pattern: lowercase letters, digits, hyphens, 3 to 40 chars, not starting/ending with a hyphen, not in a reserved list (admin, c, l, api, platform, assets, data, static). IMMUTABLE after creation (it is in printed QR codes).

datasets/{datasetId}/config/app         LIVE CONFIG (public read; Supervisor write, written by Publish)

datasets/{datasetId}/draft\_config/app   DRAFT CONFIG (editors and above read/write)

datasets/{datasetId}/live\_bundles/{type}    PUBLISHED DATA (public read; Supervisor write, written by Publish only)

&#x20;   types: locations, journeys, situations, ambiguity, notices, emergency, overrides

&#x20;   bundle doc: { datasetId, type, version (int), schemaVersion, publishedAt (server timestamp, top level), publishedBy {uid, name}, count, items\[], parts? }

&#x20;   CHUNKING: if JSON.stringify(items) exceeds 800 KB (UTF-8 bytes), split into chunk docs: the primary doc keeps id "<type>" and holds `parts: \["<type>", "<type>\_\_2", ...]`; chunk docs hold the rest of the items (for locations, split by category; otherwise by count). The adapter merges chunks in `parts` order and only accepts a set whose chunk versions are all equal. Unit-test the splitter with synthetic large data.

datasets/{datasetId}/draft\_locations/{id}, draft\_journeys/{id} (steps\[] nested inside), draft\_situations/{id}, draft\_ambiguity/{id} (options\[] nested inside), draft\_notices/{id}, draft\_emergency/{id}, draft\_overrides/{id}

&#x20;   Editors and above read/write. A draft document id MUST equal its `id` field. Drafts may NOT contain verifiedAt or verifiedBy (stamped only at Publish, inside the bundle). Soft delete = deleted: true; never hard-delete drafts from the UI except via "purge deleted" by a Supervisor.

datasets/{datasetId}/members/{uid}

&#x20;   { uid, role ("editor"|"supervisor"), name, email, active, createdAt, createdBy }

datasets/{datasetId}/feedback/{autoId}      (public create; admins read/update status)

datasets/{datasetId}/search\_log/{autoId}    (public create; admins read/delete)

datasets/{datasetId}/publish\_log/{autoId}   (members read; Supervisor create): version per type, counts, warnings accepted, publishedBy, publishedAt

datasets/{datasetId}/wizard/state           (editors+ read/write): per-step "skipped/not applicable" flags and last visited step (progress % is COMPUTED, never stored)

Platform Owner is an implicit Supervisor in every dataset. In the demo, one person may be Supervisor and also act as Editor.

search\_log decision: public clients can only CREATE (count = 1). Do not allow public updates to increment counts. The admin viewer groups identical normalised queries and shows the count and last seen.



=== 7. SECURITY RULES (firestore.rules) ===

Helper functions: isSignedIn, adminDoc(), isActiveAdmin, isPlatformOwner, member(ds), isMemberActive(ds), isSupervisor(ds) (owner OR active supervisor member), isEditorOrAbove(ds), datasetExists(ds), hasOnly/hasAll field checks, size and length limits.

Matrix (everything not listed is DENIED):

\- datasets/{ds}: read anyone; create/update/delete Platform Owner only.

\- config/app and live\_bundles/\*: read anyone; write Supervisor of that dataset only. live\_bundles writes must carry publishedAt == request.time and an increasing version.

\- draft\_\* and draft\_config, wizard: read/write editors and above of THAT dataset only. Draft writes: id == doc id, no verifiedAt/verifiedBy keys, deleted is bool if present, document size sensible.

\- admins/{uid}: read own doc; Platform Owner reads all and writes all; any active Supervisor may CREATE an admins doc for a new person only with isPlatformOwner == false and active == true (creation only, never update).

\- members: a member reads own doc; supervisors read members of their dataset; Supervisor may create/update members of their own dataset ONLY with role == "editor", never their own uid, never touching a supervisor; Platform Owner may write any member. Collection-group read of members where resource.data.uid == request.auth.uid (so a signed-in admin can list their own datasets); add the needed index/field override.

\- feedback: anyone may CREATE only if datasetExists and fields are exactly {type (one of the 5 enum values from the schema), locationId (optional string, max length), lang (one of 5), message (string, 1 to 300 chars), status == "new", createdAt == request.time}, no extra keys. Editors and above read and update ONLY status (+ statusUpdatedAt/statusUpdatedBy); Supervisors may delete (spam). Nobody else.

\- search\_log: anyone may CREATE with exactly {query (1 to 100 chars), lang, createdAt == request.time, count == 1}, no extra keys; editors and above read; editors and above delete. No updates.

\- publish\_log: members read; Supervisor creates; no update/delete.

\- Inactive admin (admins.active false) or inactive member = locked out of everything admin.

Emulator tests (tests/rules/, Vitest + @firebase/rules-unit-testing), at minimum:

&#x20; anonymous: reads datasets, config, live\_bundles; cannot read drafts, members, admins, feedback, search\_log, publish\_log; cannot write anything except valid feedback and search\_log creates; invalid feedback rejected (long message, unknown type, status "fixed", extra key, wrong dataset, missing createdAt); cannot update/delete feedback or search\_log.

&#x20; editor of A: writes drafts of A; CANNOT write live\_bundles/config of A; cannot write drafts of B; cannot write members; cannot write verifiedAt/verifiedBy in a draft; can update feedback status only (changing message rejected); can delete search\_log but not feedback.

&#x20; supervisor of A: publishes A (bundle write succeeds) but not B; can add/deactivate editors of A; cannot create a supervisor member; cannot promote self; cannot change dataset settings; can delete feedback.

&#x20; platform owner: creates datasets, edits settings, writes members anywhere, can publish anywhere.

&#x20; inactive admin / inactive member: locked out. A user with no admins doc: locked out.

&#x20; isolation: demo editor cannot touch another dataset; the two tiny sample datasets stay isolated from each other.

&#x20; Run via `npm run test:rules` which wraps `firebase emulators:exec`. All must pass.

Verify in the emulator that the rules' get() usage stays inside Firestore's per-request access-call limits for the Publish transaction (it writes several documents); if not, restructure and report.

Spam protection: validation, size limits, client throttle helper in the adapter; document optional Firebase App Check in docs/FIRESTORE\_MODEL.md but do not enable it.



=== 8. DATA SERVICE, ADAPTER, FALLBACK CHAIN ===

Implement src/data/firestoreAdapter.ts satisfying the dataService contract, scoped by datasetId.

\- Init: modular SDK, initializeFirestore with persistent local cache (multi-tab). Emulator connection when VITE\_USE\_EMULATORS=true. Config from VITE\_FIREBASE\_\* env vars.

\- Live data: ONE live listener per dataset on the live\_bundles COLLECTION (about 7 docs per session, not one doc per place), plus datasets/{ds} and config/app. Skip re-emitting when versions are unchanged. Expose per-type version, publishedAt, and a `source` of "live" | "cache" | "bundled" so the footer can show "Data updated <time>" / "Offline copy".

\- Fallback chain (src/data/fallbackChain.ts): 1) Firestore live, 2) Firestore offline cache, 3) bundled JSON at /data/datasets/<datasetId>/<file>.json. Race with a configurable timeout (default 4 s): if neither live nor cache answers in time, serve bundled data immediately and upgrade silently if live arrives later. Errors never reach the user as a broken screen. If the dataset has no live data and no bundled data, return a typed DatasetUnavailable result (not an exception). Make the chain pure and unit-testable with injected sources; test: live fails -> cache; cache empty -> bundled; late live upgrade; unknown dataset; partial chunk set rejected.

\- Public write helpers on the adapter: submitFeedback(datasetId, {type, locationId, lang, message}) and logZeroResultSearch(datasetId, query, lang). Both re-sanitise before writing (defence in depth): strip anything that looks like a phone number or email, collapse whitespace, cap at 100 (query) or 300 (message), drop empty results, debounce and de-duplicate per session, simple client throttle. Put the pure sanitiser in src/data/sanitize.ts with tests. The UI forms are wired in Prompt 5; here you only provide and test the functions (and via the rules tests).

\- Do not import the firestoreAdapter in the user portal yet. Prompt 5 swaps mock for Firestore. The temporary page src/features/dev/LiveCheck.tsx (route /dev/live/:datasetId, only when import.meta.env.DEV) subscribes to a dataset through the Firestore chain and shows source, versions, publishedAt, item counts, so we can prove "publish -> data updates without reload". Remove nothing else from the user portal.



=== 9. PUBLISH ENGINE (src/lib/publish/, pure TypeScript, no React, importable by Node scripts and tests) ===

Functions: collectDrafts, validateDrafts, diffAgainstLive, buildBundles, chunkItems, summarise, and the runPublish transaction wrapper (the only part that touches Firestore).

VALIDATION (run on a FRESH server read of all drafts, never on cached state):

&#x20; BLOCKING errors (Publish disabled):

&#x20;  - zod schema failure on any item (show collection, id, field path)

&#x20;  - English missing in any required L10n field (English is always required)

&#x20;  - duplicate ids; broken references: nearbyIds, journey step locationId, situation locationIds, ambiguity option locationId, notice locationId, override scope that point to a missing or soft-deleted location

&#x20;  - more than one journey for the same role; step orders with gaps

&#x20;  - notice endAt not after startAt; override date not YYYY-MM-DD; timing intervals invalid (start equals end, overlapping)

&#x20;  - ANY string value anywhere that contains the marker TODO-VERIFY (case-sensitive substring): list every occurrence (collection, id, field, value). This blocks Publish for a dataset whose demo flag is false. For a dataset with demo true it is a loud warning that requires an explicit "I understand" confirmation (the demo dataset deliberately contains one TEST-TODO-VERIFY record).

&#x20;  - a bundle that cannot be chunked under the size limit

&#x20; WARNINGS (Supervisor can still publish after reading): missing translations per language and field count (list by language), locations with no timings and not open24x7, locations without tags or documents or nearby, zero emergency contacts, a role with no journey, notices already expired, reviewedBy empty counts, unreferenced locations.

DIFF: compare drafts (non-deleted) with the current live bundles by deep equality ignoring verifiedAt/verifiedBy/publishedAt. Report added / changed (with the list of changed field names) / removed per type. If nothing changed, Publish is disabled ("Nothing to publish").

BUILD: soft-deleted drafts are omitted; for added/changed items stamp verifiedAt (ISO string from the client, because serverTimestamp cannot be used inside array elements) and verifiedBy (the Supervisor's name) where the schema has those fields; unchanged items keep their previous stamps; only changed types are rewritten, with version = previous + 1.

COMMIT: one Firestore transaction that re-reads the live bundle versions (abort with "Someone else published meanwhile, please review again" if they moved), writes the changed bundle docs and chunks, copies draft\_config/app to config/app (validated), and adds a publish\_log entry. Show the summary first; the Supervisor confirms.

The seed script (section 15) reuses the same engine so there is one implementation of publishing.

Unit tests (tests/publish/): each blocking error, each warning, diff, stamping, no-op publish, chunking, TODO-VERIFY scan including nested L10n and arrays, demo vs non-demo behaviour.



=== 10. ADMIN PORTAL (src/features/admin/) ===

Routes (React Router, all under /admin):

&#x20; /admin/login                          email/password, "forgot password" (sendPasswordResetEmail), clear error messages, inactive-account message

&#x20; /admin                                dataset picker: the datasets where I am a member (collection-group query on members) or all datasets for the Platform Owner, with role badges

&#x20; /admin/platform/datasets              Platform Owner only: list, create dataset (id, name, demo flag, languages with English required, time zone default Asia/Kolkata, status), edit settings (not the id), archive

&#x20; /admin/platform/admins                Platform Owner only: list admins, add admin by UID (Auth user created in the console first), activate/deactivate globally

&#x20; /admin/d/:datasetId                   dashboard: counts per type, last publish, draft-vs-live pending changes, new feedback count, setup completeness (3B), warnings

&#x20; /admin/d/:datasetId/locations | journeys | situations | ambiguity | notices | emergency | overrides | settings

&#x20; /admin/d/:datasetId/publish

&#x20; /admin/d/:datasetId/feedback | search-log | members

&#x20; 3B adds: /setup (wizard), /import, /export, /qr-sheet. Reserve these routes with placeholder pages in 3A.

Auth and guards: an AdminContext provides {user, admin, memberships, current dataset role}. Guards: RequireAuth, RequireDatasetRole(min), RequirePlatformOwner. After login, if admins/{uid} is missing or inactive, or the member is inactive, sign out with a clear message. Buttons the role cannot use are hidden or disabled with a reason, but rules remain the real protection. The Editor sees no Publish button, no members management, no settings publish.

Shared editor framework (build once, reuse everywhere, including the 3B wizard):

&#x20; - L10nField: one tab per dataset language, "translation missing" flag on blank tabs (English is flagged as required), character count, copy-from-English helper, paste-friendly, right font for each script.

&#x20; - ListField (ordered, add/remove/reorder), PipeFreeText guard (no | in CSV-bound text is only enforced in the CSV layer, not here), IdPicker (search locations by name/id in any language), TimingsEditor (per weekday: closed / 24h / one or more intervals, "copy to all weekdays", open24x7 toggle; it must use the timing grammar parser/formatter from section 12 so UI and CSV share one implementation), ContactsEditor (aligned label per language + phone), DocumentsEditor (aligned per language).

&#x20; - Forms validate with the SAME zod schemas from src/data. Save writes the DRAFT.

&#x20; - Location id: editable only when creating, read-only afterwards, with the text "IDs are printed in QR codes and can never change; edit the display name instead". Validate the id pattern and uniqueness.

&#x20; - Soft delete with a "where is this used" list (nearby, journeys, situations, ambiguity, overrides, notices). Show deleted toggle, restore.

&#x20; - Optimistic concurrency: on save compare the loaded updatedAt with the server copy in a transaction; if someone else saved meanwhile, show a conflict message and let the user reload or overwrite.

&#x20; - Every list: search/filter, pagination or virtualised list (limit reads: load drafts once per session with get(), not live listeners; refresh button).

Editors for: locations (all fields in the schema), journeys (role, title, ordered steps with location picker and per-language note), situations (phrases per language incl. roman, tags, ordered locationIds, isEmergency), ambiguity (terms per language, options with location and per-language one-line difference), notices (text, start/end in the dataset's time zone, severity, optional location), emergency (label, phone, order, icon), overrides (date, scope, closed/special hours, hours, reason), settings (draft\_config: campusName, supervisor name/role/email/phone, defaultLanguage, qrBaseUrl; qrBaseUrl placeholder https://example.invalid shows a warning banner).

Publish page: runs the fresh validation, shows the summary (counts, changed ids with changed field names, blocking errors with links to the item, warnings, TODO-VERIFY list), Publish button only for Supervisors/Owner and only when there are no blocking errors; success shows the new versions.

Feedback inbox: filter by status (new, reviewed, fixed), type, location; change status; Supervisor can delete spam; paginated.

Search log viewer: groups identical normalised queries with count and last seen, filter by language, delete selected, "create situation from this query" shortcut (prefills a draft situation phrase).

Members page: Supervisor sees and manages Editors of this dataset (add by UID after creating the Auth user in the console, activate/deactivate); Platform Owner can also manage Supervisors. Show clear text explaining the two-step process (create Auth user, then add by UID).

Export snapshot button (Supervisor): downloads a zip (fflate) with the CURRENT LIVE data in exactly the per-dataset file layout of public/data/datasets/<id>/ (dataset.json, config.json, locations.json, ... ), so it can be unzipped into the repo to refresh the fallback files. The files must pass `npm run validate:data`.



=== 11. SCRIPTS (scripts/, run with tsx, emulator by default) ===

\- seed-firestore: `npm run seed:emulator -- --dataset <id|all>`. Reads public/data/datasets/<id>/, creates datasets/{id}, config/app, draft\_config/app, all draft\_\* collections, then publishes the first bundles through the SAME publish engine. Safety: by default it publishes only datasets with demo true (demo and the two tiny samples); real datasets are loaded into drafts only and published only if validation passes without --force. A production target needs both `--prod` and `--confirm-project <id>` and PRODUCTION\_COMMANDS allowed, and refuses to overwrite non-empty drafts without --overwrite. The demo's TEST-TODO-VERIFY record needs `--allow-todo-verify` (demo only).

\- bootstrap-owner, create-admin (Admin SDK; emulator by default) for creating admins/{uid} and member docs.

\- export-snapshot: `npm run export:snapshot -- --dataset <id>` writes live bundles to ./snapshot-out/<id>/ (never overwrites public/data unless --to-fallback is given).

\- validate:data from Prompt 1 keeps working and is extended to run over every dataset folder and its csv/ files if useful.

\- npm scripts: dev, dev:emu, emulators, test, test:rules, test:integration, seed:emulator, validate:data, lint, typecheck. `npm run emulators` starts Auth, Firestore, Hosting and the UI on fixed ports documented in README.



=== 12. SESSION 3B DETAILS: CSV, WIZARD, QR ===

12.1 CSV library (src/lib/csv/, pure TypeScript, no Firebase, fully unit-tested)

\- Implement EXACTLY docs/data/CSV\_FORMAT\_SPEC.md from Prompt 2 (nine files: locations, journeys, journey\_steps, situations, ambiguity, ambiguity\_options, notices, emergency, overrides). Where the spec and the zod schemas disagree, the schemas win and the disagreement goes into the report.

\- Modules: parse (Papa Parse, strip BOM, RFC 4180), serialize (UTF-8 with BOM, fixed column order from the template headers, RFC 4180 quoting), column definitions (single source of truth; a test asserts they equal the headers of every public/data/templates/\*.template.csv), field mappers (flat columns <-> nested objects: L10n suffixes, pipe lists, position-aligned lists, contacts label+phone pairing, timings), the timing grammar (empty, closed, 24h, HH:mm-HH:mm, several intervals with ;, midnight crossing, time normalisation 9:00 -> 09:00) with parseTimingCell / formatTimingCell, join logic for journeys + journey\_steps and ambiguity + ambiguity\_options, and per-row validation using the real zod schemas.

\- Error and warning catalogue: implement every message in the spec, with row number and column, in the style "row 14: closing time before opening time". File-level errors (missing required column, unreadable file, wrong file type) block that file. Detect Excel damage: mojibake or U+FFFD in text ("This file does not look like UTF-8. In Excel use Save As > CSV UTF-8"), scientific-notation phone numbers (9.18E+11), non-ISO dates (08/12/2026, 8-Dec-26) with a fix hint, ids not matching the pattern, list-length mismatches across languages (warning), unknown columns (warning), columns for languages the dataset does not use (warning, ignored), a literal pipe inside text.

\- Round-trip tests (tests/csv/): for the demo dataset and for each tiny sample dataset that has a csv/ folder: (1) parse every csv/\*.csv -> build records -> deep-equal the dataset JSON (same order, same values; document any normalisation); (2) serialize the JSON -> must equal the csv/\*.csv text (normalise line endings only); (3) template headers == column definitions; (4) a CSV with Excel-style damage produces the expected errors; (5) timing grammar table tests. Mismatches caused by wrong data go into docs/data/ROUNDTRIP\_REPORT.md for me to take back to Prompt 2; mismatches caused by your code are your bug to fix.

12.2 Import screen (/admin/d/:datasetId/import)

\- Steps: choose the dataset (fixed by route) -> upload one or several CSV files (auto-detect the file type from header columns, with a manual override) -> parse and validate in the browser (no server) -> PREVIEW table per file with row status (new / update / unchanged / error), an "errors only" filter, and the first 3 errors inline -> choose per file (and per row for existing ids) UPDATE or SKIP -> confirm -> write to DRAFT collections only (batched writes of at most 400, updatedAt/updatedBy set, never touching live\_bundles or config/app) -> result report (created, updated, skipped, failed).

\- Row-level errors exclude that row; the admin may import the valid rows only after an explicit confirmation showing the exclusion count. File-level errors block the file.

\- Cross-file reference checks use the union of the uploaded files and the existing drafts ("locationId LAB-X does not exist").

\- Always show the permanent notice: "Save your Excel file as CSV UTF-8, or Kannada, Hindi, Tamil and Telugu text will turn into garbage." Link the downloadable templates from public/data/templates. Limits: 5 MB and 5,000 rows per file with a friendly message.

\- Editors and Supervisors may import; the result is drafts only, so a Supervisor must still Publish.

12.3 Export screen (/admin/d/:datasetId/export)

\- Choose source: Drafts (latest edits) or Published (live), choose files, optional "include deleted". Downloads CSV with BOM using the same serializer as the tests, so it re-imports unchanged. Explain the Excel hazards on the page (CSV UTF-8, phones as Text, ISO dates). Stretch: a native-speaker review sheet export per language.

12.4 Setup wizard (/admin/d/:datasetId/setup)

\- Steps in this order: (1) College and supervisor details (draft\_config; dataset name/languages/time zone shown read-only for non-owners), (2) Locations: add one at a time with a card-style form, "Location 3 of 12", save and next, save and close, jump to any existing location, status chip per location (complete / needs translation / needs timings), (3) Emergency contacts, (4) Holidays and exam days, (5) First-day checklists (four roles, ordered steps), (6) Situations and ambiguous words.

\- It reuses the section 10 form components and writes the SAME drafts. It is a front end, not a second system. Show a stepper, Back/Next, a "Mark this step as not applicable" option stored in wizard/state, and "Setup N% complete".

\- Completeness (src/lib/completeness/computeCompleteness.ts, pure, tested): returns {percent, steps\[{id, status, weight}], issues\[{severity, message, link, count}]}. Define the weights and the per-step completion rules in a table in docs/ADMIN\_GUIDE.md. At least: config filled (campus name, supervisor name/phone/email, default language, qrBaseUrl not the placeholder), at least 1 location and every location complete for the dataset's languages, at least 1 emergency contact with phone, journeys for all four roles with at least 1 step each (or step marked not applicable), situations present or marked not applicable, ambiguity optional. Issues must read like "12 locations have no Tamil name", "5 locations have no timings", "Role applicant has no checklist", and link to a filtered list. The dashboard shows the same number.

12.5 QR sheet (/admin/d/:datasetId/qr-sheet)

\- URL = <qrBaseUrl>/c/<datasetId>/l/<LOCATION-ID> (qrBaseUrl from the LIVE config; if it is still https://example.invalid show a blocking red banner "Do not print: the real domain is not set"). Use the qrcode library, error correction level Q.

\- Source list defaults to PUBLISHED locations; a toggle adds unpublished drafts with a warning. Select all/none/by category.

\- Printable A4 grid with print CSS: QR size selectable 4 to 6 cm (never below 4 cm), under each QR the location name in English and in a chosen local language (default Kannada if the dataset has it, otherwise the first non-English language), plus the small location id. Indic fonts must render in print. Use window.print() so the user can print or "Save as PDF". Include a text list of the URLs for testing. Add a reminder: test each printed QR on at least two phones before sticking.

\- Test: URL builder and QR payload tests for several datasets and ids, including that the dataset id is part of the URL.



=== 13. SESSION 3A MILESTONES ===

3A-1  Firebase wiring: firebase.json (Hosting SPA rewrite to index.html so /c/:datasetId/l/:id and /admin/\* deep links work, emulators), .firebaserc, .env.example, SDK init with emulator switch, firestore.indexes.json (feedback by status+createdAt, feedback by type, search\_log by createdAt, members collection group on uid), docs/SETUP\_FIREBASE.md, docs/FIRESTORE\_MODEL.md. Check: emulators start.

3A-2  Rules + emulator tests (section 7). Check: npm run test:rules green.

3A-3  Publish engine + tests (section 9) and chunker. Check: unit tests green.

3A-4  firestoreAdapter + fallbackChain + sanitize + tests, temporary /dev/live page (section 8).

3A-5  Seed script and bootstrap/create-admin (section 11). Check: seed the demo and both tiny samples into the emulator; isolation verified.

3A-6  Auth, AdminContext, guards, dataset picker, platform pages (datasets, admins), members page.

3A-7  Shared editor framework + all seven content editors + settings (draft\_config) + soft delete + concurrency check.

3A-8  Publish page, publish\_log, export snapshot (UI and script), feedback inbox, search-log viewer, dashboard (basic).

3A-9  Integration test (tests/integration/): against the emulators, sign in as supervisor with the Auth emulator, edit a draft, publish, and assert that a SECOND client with an active listener receives the new version within 5 seconds without reload; assert an Editor's publish attempt is rejected; assert two datasets stay isolated.

3A-10 Docs: update README, PROJECT\_CONTEXT.md, docs/TESTING\_P3.md (manual browser checks: DevTools offline reload, blocked Firestore, publish live update on a phone). Commit and tag prompt-3a-done. Then write "SESSION 3A DONE" with the checklist results and wait for "continue".



3A DONE WHEN

\- Editor can save a draft but cannot publish; Supervisor can publish; Platform Owner can create a dataset.

\- Publish changes the live bundle and the dev page updates without reload (integration test + manual check).

\- Anonymous can create feedback/search\_log and read nothing except datasets, config and live bundles (rules tests).

\- With the network cut, the dev page falls back to cache or bundled data (unit tests for the chain; manual browser check documented).

\- Publish blocks on a TODO-VERIFY field in a non-demo dataset (test) and warns/confirms in the demo.

\- All rules tests, publish tests, adapter tests and the integration test pass; typecheck and lint clean; app still builds; the user portal is unchanged and still works on the mock adapter.



=== 14. SESSION 3B MILESTONES ===

3B-1  CSV library with the timing grammar, column definitions, mappers, validation, error catalogue, and the round-trip tests on the demo dataset and tiny samples (section 12.1). Check: tests green; ROUNDTRIP\_REPORT.md written if data mismatches were found.

3B-2  Import screen (12.2) with preview, per-row update/skip, draft-only write, result report. Include an automated test of the import commit logic against the emulator: import the demo CSVs into an empty dataset, then assert drafts equal the demo JSON and live bundles are untouched.

3B-3  Export screen (12.3), re-import of an exported file yields "unchanged" for every row.

3B-4  Completeness function and tests (12.4), dashboard bar, issues list.

3B-5  Setup wizard (12.4) reusing the editors; wizard state doc; stepper.

3B-6  QR sheet (12.5) and tests.

3B-7  Docs: docs/ADMIN\_GUIDE.md (for a Supervisor: roles, the two-step account creation, draft vs publish, CSV workflow with the Excel warnings, wizard, QR printing), update README, PROJECT\_CONTEXT.md, docs/TESTING\_P3.md (add CSV and QR checks). Commit and tag prompt-3-done.



3B DONE WHEN

\- A native Excel-edited CSV UTF-8 file round-trips; a wrongly saved file produces the encoding warning instead of garbage.

\- Import shows row-level errors such as "row 14: closing time before opening time", lets me choose update/skip, and writes drafts only.

\- Export then re-import shows all rows unchanged; CSV <-> JSON round-trip tests pass on the demo dataset.

\- The wizard completes a dataset from empty to 100% completeness on the emulator, and the dashboard shows the same percentage; issue lines like "N locations have no Tamil name" appear and link to the filtered list.

\- QR sheet builds correct /c/<datasetId>/l/<ID> URLs, refuses to print with the placeholder domain, QR size never below 4 cm.

\- All earlier 3A tests still pass.



=== 15. SELF-CHECK BEFORE EACH MILESTONE REPORT ===

\- Every path in code includes datasetId; no query anywhere can read another dataset's data.

\- No client code writes live\_bundles or config/app except the publish transaction.

\- No admin-only data is readable by anonymous users (rules tests prove it).

\- No secret or service account key in the repo; .env.local ignored.

\- firebase-admin appears only under scripts/ and tests/.

\- Drafts never contain verifiedAt/verifiedBy; the bundle stamping uses ISO strings, not serverTimestamp inside arrays.

\- IDs are immutable after creation in UI and in rules where feasible.

\- User portal files untouched (git diff on src/features/user must be empty).

\- PROJECT\_CONTEXT.md matches reality.



=== 16. FINAL REPORT (end of 3B) ===

1\) What was built, per milestone, with the commands you ran and the results. 2) Every deviation from this prompt and from the schemas, and why. 3) Schema or CSV-spec suggestions to take back to Prompt 2. 4) Dependencies added. 5) Known limits (for example: published data relies on the device clock, voice and PWA are not part of this prompt, search\_log counts are aggregated by admins, Spark limits to be checked). 6) What Prompt 4 can rely on (the unchanged dataService contract, dataset-scoped routes) and what Prompt 5 must do (swap mock for the Firestore chain, wire feedback and search logging with the sanitiser, PWA caching of /data/datasets/\*\*, restyle admin, remove /dev/live, real domain for qrBaseUrl, real emergency numbers, final snapshot export committed as fallback). 7) A block ready to paste into PROJECT\_CONTEXT.md: status, Firebase project id, admin accounts (no passwords), route map, Firestore model summary, npm scripts, test commands. 8) What I must bring back to Claude: the final report, ROUNDTRIP\_REPORT.md if any, failing test output if any, and the PROJECT\_CONTEXT.md block.



Start now: read section 3, then post your PLAN for Session 3A and wait for "approved".


