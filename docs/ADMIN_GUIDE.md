# CampusGuide Admin & Supervisor Guide

This guide covers daily administration of a CampusGuide dataset (`/admin/*`), from adding team members and entering campus data to publishing live updates and printing QR posters.

---

## 1. Roles & Permissions

Every admin action is enforced both in the Admin UI and in server-side Firestore Security Rules (`firestore.rules`):

| Role | Scope | What They Can Do |
| --- | --- | --- |
| **Platform Owner** | Platform-wide (`admins/{uid}` with `isPlatformOwner: true`) | Create/edit/archive datasets, manage global `admins/{uid}` records, act as Supervisor in every dataset |
| **Supervisor** | Per dataset (`datasets/{datasetId}/members/{uid}`) | Everything an Editor can do **plus** Publish live bundles, purge soft-deleted drafts, delete spam feedback, and manage **Editors** in their dataset |
| **Editor** | Per dataset (`datasets/{datasetId}/members/{uid}`) | Edit drafts (`locations`, `journeys`, `situations`, `ambiguity`, `notices`, `emergency`, `overrides`, `settings`), run CSV import/export, use the Setup Wizard, triage feedback status, view/delete search logs |

- A person can be **Supervisor** in one dataset and **Editor** in another.
- If an admin's global `admins/{uid}.active` is `false` or their dataset `active` flag is `false`, they are signed out and blocked from all admin reads/writes.

---

## 2. Two-Step Account Creation (Adding Admins & Editors)

CampusGuide runs on Firebase's free Spark plan with **no Cloud Functions**, so creating new Firebase Auth accounts happens in the Firebase Console:

1. **Step 1 — Create Auth User (Firebase Console)**:
   - Open **Firebase Console -> Authentication -> Users -> Add user**.
   - Enter the person's email and temporary password, then copy their **User UID**.
2. **Step 2 — Grant Dataset Access (Admin Portal)**:
   - Sign in as a **Supervisor** (to add an **Editor** to your dataset) or **Platform Owner** (to add Supervisors/Owners).
   - Open **Members** (`/admin/d/:datasetId/members`) or **Platform Admins** (`/admin/platform/admins`).
   - Paste the copied **UID**, name, email, and role, then save.
   - Ask the new teammate to sign in at `/admin/login` (they can use **Forgot Password** to set their own password).

---

## 3. Drafts vs. Publish Lifecycle

- **Every edit stays in Drafts**: Saving in any editor, using the Setup Wizard, or running CSV Import writes only to `draft_*` and `draft_config/app`. Visitors on the public portal never see unapproved drafts.
- **Pre-Publish Validation**: Opening **Publish** (`/admin/d/:datasetId/publish`) runs fresh server-side checks across all drafts:
  - **Blocking errors**: Zod schema failures, missing English text, duplicate IDs, broken location references, invalid dates/timings, or any `TODO-VERIFY` marker in a **non-demo** (`isDemo: false`) dataset.
  - **Demo `TODO-VERIFY` warning**: Datasets with `isDemo: true` display a loud warning listing `TODO-VERIFY` fields and require ticking **"I understand"** before publishing.
  - **Warnings**: Missing translations per language, missing timings, missing emergency contacts, expired notices, etc.
- **Atomic Publish**: Clicking **Publish** runs a single Firestore transaction that stamps `verifiedAt` and `verifiedBy`, increments bundle versions, copies `draft_config/app` -> `config/app`, and records an audit entry in `publish_log`.
- **Snapshot Zip Export**: Supervisors can also download a `.zip` of the live JSON bundles directly from the Publish page.

---

## 4. CSV Workflow & Excel Hazards

Navigate to **CSV Import** (`/admin/d/:datasetId/import`) and **CSV Export** (`/admin/d/:datasetId/export`) for bulk spreadsheet editing across the 9 CSV files (`locations`, `journeys`, `journey_steps`, `situations`, `ambiguity`, `ambiguity_options`, `notices`, `emergency`, `overrides`).

### Important Microsoft Excel Hazards
1. **UTF-8 & Indic Scripts (`kn`, `hi`, `ta`, `te`)**:
   - Excel's standard *"CSV (Comma delimited) (*.csv)"* uses ANSI/Windows-1252 encoding and permanently turns Kannada, Hindi, Tamil, and Telugu text into `????` or garbled characters.
   - Always choose **File -> Save As -> CSV UTF-8 (Comma delimited) (*.csv)**. CampusGuide exports include a UTF-8 BOM (`\uFEFF`) automatically.
2. **Phone Numbers**:
   - Format `contacts_phone` and `phone` columns as **Text** before typing, and include a `+` prefix (e.g. `+91 80 1234 5678`) so Excel does not convert numbers to scientific notation (`9.18E+11`).
3. **Dates & Timing Ranges**:
   - Format `date` (`YYYY-MM-DD`), `startAt` / `endAt` (`YYYY-MM-DD HH:mm`), `timings_*`, and `hours` columns as **Text** before editing so Excel does not convert `09:00-13:00` or `2026-12-08` into locale dates or `0.375` serial numbers.
4. **Pipe Lists (`|`)**:
   - Multi-value fields (`tags`, `altNames_*`, `phrases_*`, `documents_*`, `contacts_label_*`, `contacts_phone`, `nearbyIds`, `locationIds`) use `|` as separator. Literal `|` inside normal single-value text is forbidden.

### Importing Safely
- Paired files (`journeys.csv` + `journey_steps.csv`, and `ambiguity.csv` + `ambiguity_options.csv`) must be uploaded together.
- Review the preview table (`new`, `update`, `unchanged`, `error`) and choose **Skip existing** or **Update existing** per file or per colliding row.
- File size limit: **5 MB** and **5,000 rows** per CSV file.
- Re-importing an unmodified exported CSV shows `unchanged` for every row.

---

## 5. Setup Wizard & Completeness Scoring Table

Open **Setup Wizard** (`/admin/d/:datasetId/setup`) to configure a campus step by step using the shared forms. Progress is computed dynamically from live drafts and `wizard/state` (the percentage is never stored statically).

| Step ID | Section | Weight | Completion Rule | Skippable ("Not Applicable")? |
| --- | --- | --- | --- | --- |
| `config` | College & Supervisor Details | **20%** | Campus English name, Supervisor name/email/phone, valid `defaultLanguage`, and `qrBaseUrl` set to a real domain (not `https://example.invalid`) | No |
| `locations` | Campus Locations | **30%** | At least 1 active location, and every active location has `name` + `whereText` in all enabled dataset languages plus either `open24x7` or weekday timings | No |
| `emergency` | Emergency Contacts | **15%** | At least 1 emergency contact with non-empty English label and phone number | No |
| `overrides` | Holidays & Exam Days | **10%** | At least 1 override record, **or** marked not applicable in `wizard/state` | Yes |
| `journeys` | First-Day Checklists | **15%** | All 4 roles (`student`, `parent`, `visitor`, `applicant`) each have a journey with >= 1 step, **or** marked not applicable | Yes |
| `situations` | Situations & Ambiguous Words | **10%** | At least 1 situation configured, **or** marked not applicable (`ambiguity` is optional) | Yes |

The Dashboard (`/admin/d/:datasetId`) and Setup Wizard display matching completeness percentages and clickable issue links (for example, *"12 locations have no Tamil name"* links directly to `/admin/d/:datasetId/locations?filter=missing-name-ta`).

---

## 6. Printable A4 QR Poster Sheet

Open **QR Sheet** (`/admin/d/:datasetId/qr-sheet`) to generate A4 posters for physical signage:

- **URL Format**: `<qrBaseUrl>/c/<datasetId>/l/<LOCATION-ID>` with QR **Error Correction Level `Q`**.
- **Domain Safety Guard**: If `qrBaseUrl` is still `https://example.invalid` (or invalid), printing is blocked with a red warning banner. Update `qrBaseUrl` in **Settings** and **Publish** before printing.
- **Defaults**: Uses **published** locations by default so visitors never scan unpublished QR codes (an optional warning toggle allows previewing drafts).
- **Sizing & Print**: QR size is constrained between **4.0 cm and 6.0 cm** (never below 4 cm). Captions display English, the chosen local language (default Kannada `kn` when enabled), and `LOCATION-ID`.
- **On-Campus Check**: Use the browser's **Print -> Save as PDF** (`A4`), print a sample sheet, and **test each QR on at least two physical phones** before sticking posters around campus.
