# CampusGuide CSV Format Specification (v1.0)

This specification defines the exact CSV import/export contract implemented by the CampusGuide Admin Portal (Prompt 3B) and used by dataset templates and bundled CSV snapshots.

---

## 1. File Encoding, Delimiters, and Quoting

| Property | Requirement |
| --- | --- |
| Character encoding | **UTF-8 with BOM** (`0xEF 0xBB 0xBF` / `\uFEFF`) so Microsoft Excel displays Kannada, Hindi, Tamil, and Telugu without character corruption. |
| Line endings | Accepts `\r\n` (CRLF) or `\n` (LF). Exports should emit `\r\n` for Excel compatibility. |
| Delimiter | Comma (`,`). |
| Quoting (RFC 4180) | Any cell containing `,`, `"`, `\r`, or `\n` **must** be wrapped in double quotes (`"`). Literal double quotes inside a quoted field are escaped as `""`. |
| Header row | Exactly **one** header row at line 1. Column names are **exact and case-sensitive**. Column order is fixed as defined in Section 6. |
| Dataset scoping | There is **no `datasetId` column**. The target dataset is selected in the Admin Portal before importing. |

### Header Handling Rules
- **Missing required column**: Import **fails** with a file-level error.
- **Unknown extra column**: Import produces a **warning** and ignores the column.
- **Reordered columns**: Importer should match by exact column name after verifying all required columns exist, while exports always emit columns in the canonical fixed order.

---

## 2. Row Keys, Update/Skip Rules, and Draft Landing

1. **Draft-only target**: CSV imports always write into **draft** data (`draft_*` collections), never directly into published live bundles. Publishing remains a separate Supervisor action.
2. **Row keys**:
   - Entity files (`locations`, `journeys`, `situations`, `ambiguity`, `notices`, `emergency`, `overrides`): keyed by `id`.
   - `journey_steps.csv`: composite key `journeyId + order`.
   - `ambiguity_options.csv`: composite key `ambiguityId + order`.
3. **Duplicate keys inside the same CSV file**: Blocking **error** (`row 8: duplicate id "LIB-MAIN" (first seen at row 3)`).
4. **Existing draft ID collisions**:
   - Before committing, the importer compares incoming row keys against existing draft records in the selected dataset.
   - Admin selects a policy:
     - **Per-file default**: `Update existing` (overwrite matching draft record) or `Skip existing` (keep existing draft record unchanged).
     - **Per-row override**: Admin may toggle individual colliding rows between `Update` and `Skip` in the preview table.
   - Rows with new IDs are always **Inserted**.

---

## 3. Data Types, Lists, and Alignment Rules

### 3.1 Booleans
- Canonical export format: `TRUE` or `FALSE`.
- Accepted on import (case-insensitive, trimmed): `true`, `false`, `yes`, `no`, `1`, `0`.
- Any other non-empty value in a boolean column is a row-level **error**.

### 3.2 Localised Text Columns
- Localised fields expand into one column per supported language using suffixes: `_en`, `_kn`, `_hi`, `_ta`, `_te`.
- Transliterated / phonetic terms use `_roman` where defined.
- **Templates** include all five language columns.
- **Dataset-specific CSVs** only require columns for the languages enabled in that dataset's `config.json` (`_en` is always required). Disabled-language columns present in a file trigger a **warning** and are ignored unless enabled.

### 3.3 Pipe-Delimited Lists (`|`)
- Multi-value fields (`tags`, `altNames_*`, `phrases_*`, `terms_*`, `contacts_label_*`, `contacts_phone`, `documents_*`, `nearbyIds`, `locationIds`) use the pipe character `|` as item separator (e.g., `books|study|id-card`).
- Whitespace around `|` is trimmed on import (`a | b` -> `["a", "b"]`).
- An empty cell represents an empty list (`[]`).
- Empty list items (e.g., `a||b` or trailing `|`) trigger a **warning** and are dropped, or an **error** if positional alignment breaks.
- Literal `|` characters inside individual item text are **forbidden**.

### 3.4 Position-Aligned Lists vs. Independent Lists
- **Position-aligned lists**:
  - `contacts_label_en`, `contacts_label_kn`, `contacts_label_hi`, `contacts_label_ta`, `contacts_label_te`, and `contacts_phone` are position-aligned: item `i` in `contacts_label_<lang>` describes item `i` in `contacts_phone`.
  - `documents_en`, `documents_kn`, `documents_hi`, `documents_ta`, `documents_te` are position-aligned across enabled languages: item `i` in `documents_kn` is the translation of item `i` in `documents_en`.
  - If `contacts_label_en` and `contacts_phone` have different counts, emit a row-level **error** (`row 5: contacts_label_en has 2 items but contacts_phone has 1`).
  - If `documents_<lang>` count differs from `documents_en` count, emit a row-level **warning** (`row 5: documents_kn has 2 items while documents_en has 3`).
- **Independent (non-aligned) lists**:
  - `altNames_*`, `phrases_*`, and `terms_*` are independent lists of search variants/phrases per language. Their item counts do **not** need to match across languages.

### 3.5 Dates and Date-Times
- **Date (`overrides.date`)**: Strictly `YYYY-MM-DD` (e.g., `2026-12-08`). Other formats (such as `08/12/2026` or `8-Dec-26`) are rejected with an error because Excel silently rewrites locale-ambiguous dates.
- **Date-Time (`notices.startAt`, `notices.endAt`)**: Strictly `YYYY-MM-DD HH:mm` in the dataset's configured `timezone` (e.g., `2026-12-08 09:00`), with no timezone offset in the cell. The importer converts this local wall-clock timestamp to ISO-8601 (`IsoDateTimeSchema`) when saving JSON/Firestore.
- `notices.endAt` must be strictly later than `notices.startAt` (otherwise error).

### 3.6 Phone Numbers
- Exported and recommended in spaced international format: `+91 80 1234 5678` or `+91 00000 00001`.
- Importer strips extra internal/surrounding spaces when validating/storing, while preserving `+` and digits/hyphens as needed.
- **Empty phone**: Allowed in `locations.csv` when a location has no contacts (`contacts_phone` empty and `contacts_label_*` empty), or triggers a missing-info warning if a contact label exists without a phone number (or vice versa, see Section 8).

---

## 4. Timing Cell Grammar

Used by `locations.csv` (`timings_mon` through `timings_sun`) and `overrides.csv` (`hours`).

| Cell value | Meaning | Normalized JSON (`TimingsSchema`) |
| --- | --- | --- |
| *(empty)* | No timing information provided for this day | `[]` |
| `closed` | Explicitly closed all day (case-insensitive) | `[]` |
| `24h` | Open the whole day (case-insensitive) | `[["00:00", "23:59"]]` |
| `HH:mm-HH:mm` | Single open interval (24-hour clock) | `[["HH:MM", "HH:MM"]]` |
| `interval;interval` | Multiple intervals on the same day, separated by `;` | `[["HH:MM", "HH:MM"], ["HH:MM", "HH:MM"]]` |

### Time Normalization & Interval Validation Rules
1. **Time normalization**: `9:00`, `09:00`, and `09:00:00` are normalized to `09:00` (`HH:MM`, zero-padded 24-hour clock `00:00`–`23:59`).
2. **Equal start and end**: `09:00-09:00` -> **Error** (`opening and closing time cannot be equal`).
3. **Midnight-crossing intervals**:
   - An interval where `close < open` (e.g., `20:00-01:00` or `22:00-02:00`) is treated as **midnight-crossing** and belongs to the starting day.
   - If the computed midnight-crossing span exceeds **16 hours** (e.g., `17:00-09:00`, which is 16h, or `18:00-09:00`, 15h — specifically `span > 16h` like `20:00-14:00` = 18h, or likely swapped AM/PM such as `17:00-09:00`!), the importer flags a **warning** (or if clearly unintentional non-overnight reversal on an `overrides` / daytime interval, shows `"row N: closing time before opening time"`).
   - Recommended heuristic for Prompt 3B:
     - If `close < open` and `open >= "18:00"` and `close <= "06:00"`, treat as valid midnight-crossing (no warning).
     - If `close < open` and span `<= 16h` outside late-night hours, allow with a warning (`possible midnight crossing; verify closing time`).
     - If `close < open` and span `> 16h` (e.g., `17:00-09:00` or `13:00-09:00`), reject with **Error**: `"row N: closing time before opening time"`.
4. **Overlapping intervals**: Two intervals on the same day that overlap (e.g., `09:00-13:00;12:30-17:00`) -> **Error**.
5. **`open24x7` interaction**: When `locations.open24x7` is `TRUE`, `timings_mon..sun` may be left empty in CSV; the importer populates `[["00:00", "23:59"]]` for all 7 days in JSON.

---

## 5. Excel Hazards & Authoring Guide

Editors frequently open and save CSVs in Microsoft Excel or Google Sheets. Prompt 3B documentation and UI hints must warn editors about these hazards:

1. **Missing UTF-8 BOM / Wrong Save Format**:
   - Excel's default *"CSV (Comma delimited) (*.csv)"* saves in legacy Windows-1252/ANSI encoding, permanently destroying Kannada, Hindi, Tamil, and Telugu text into `????`.
   - Always save using **"CSV UTF-8 (Comma delimited) (*.csv)"** and ensure the UTF-8 BOM is preserved.
2. **Phone Numbers Become Scientific Notation**:
   - Typing `918012345678` without formatting converts the cell to `9.18E+11` and loses digits.
   - **Mitigation**: Always start numbers with `+` and spaces (e.g., `+91 80 1234 5678`) AND format phone columns as **Text** before typing.
3. **Dates Silently Mutate**:
   - Typing `08/12/2026` or `8-12-2026` causes Excel to swap day/month depending on Windows locale or save `08-Dec-26`.
   - **Mitigation**: Format date columns (`startAt`, `endAt`, `date`) as **Text** and type strictly `YYYY-MM-DD` (or `YYYY-MM-DD HH:mm`).
4. **Times and Ranges Become Dates**:
   - Typing `09:00-13:00` can trigger Excel formatting; typing `9-5` turns into `05-Sep`! Typing `09:00` can auto-format to `9:00:00 AM` or a floating-point serial (`0.375`).
   - **Mitigation**: Format all `timings_*` and `hours` columns as **Text** before editing.
5. **Leading Zeros Stripped**:
   - Numeric-looking IDs or zero-padded times (e.g., `09:00` or `001`) lose leading zeros unless formatted as Text.
6. **Auto-Capitalisation & Case Sensitivity**:
   - Mobile/desktop spreadsheets may auto-capitalise the first letter of `id` or `category` (e.g., `Academic` instead of `academic`) or lowercase `TRUE`/`FALSE`. Importer trims whitespace and normalizes booleans/IDs where safe, while rejecting unknown enum values.

---

## 6. File-by-File Column Specification

### 6.1 `locations.csv` (49 columns)

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | `^[A-Z0-9]+(-[A-Z0-9]+)*$` | `LIB-MAIN` |
| 2 | `category` | enum | Yes | `academic`, `admin`, `food`, `medical`, `hostel`, `gate`, `sports`, `transport`, `facility`, `other` | `academic` |
| 3 | `deleted` | boolean | Yes | `TRUE` or `FALSE` | `FALSE` |
| 4 | `name_en` | string | Yes | Non-empty text | `Central Library` |
| 5–8 | `name_kn..te` | string | Cond | Text in target script | `ಕೇಂದ್ರ ಗ್ರಂಥಾಲಯ` |
| 9–13 | `altNames_en..te` | pipe list | No | Pipe-separated strings | `Library\|Reading Room` |
| 14 | `altNames_roman` | pipe list | No | Romanised search terms | `granthalaya\|pustakalaya` |
| 15–19 | `description_en..te` | string | No | Short plain description | `Books, study halls, and journals.` |
| 20 | `whereText_en` | string | Yes | Block, floor, landmark | `Block C, Ground Floor, opposite Main Lawn` |
| 21–24 | `whereText_kn..te` | string | Cond | Translated location text | `ಬ್ಲಾಕ್ ಸಿ, ನೆಲ ಮಹಡಿ` |
| 25 | `tags` | pipe list | No | Lowercase search keywords | `books\|study\|membership` |
| 26 | `open24x7` | boolean | Yes | `TRUE` or `FALSE` | `FALSE` |
| 27–33 | `timings_mon..sun` | timing | No | Timing grammar (Sec 4) | `09:00-13:00;14:00-17:30` |
| 34–38 | `contacts_label_en..te` | pipe list | No | Position-aligned labels | `Circulation Desk\|Librarian` |
| 39 | `contacts_phone` | pipe list | No | Position-aligned phones | `+91 00000 00004\|+91 00000 00005` |
| 40–44 | `documents_en..te` | pipe list | No | Position-aligned docs | `College ID card\|2 passport photos` |
| 45 | `nearbyIds` | pipe list | No | Valid `Location.id` values | `CANTEEN-1\|GATE-2` |
| 46–49 | `reviewedBy_kn..te` | string | No | Department name (leave empty for unreviewed drafts) | *(empty)* |

---

### 6.2 `journeys.csv` (7 columns)

One row per role per dataset.

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | Row key referenced by `journey_steps.csv` (recommended: `student`, `parent`, `visitor`, `applicant`) | `student` |
| 2 | `role` | enum | Yes | `student`, `parent`, `visitor`, `applicant` | `student` |
| 3 | `title_en` | string | Yes | Non-empty journey title | `New Student Day-One Checklist` |
| 4–7 | `title_kn..te` | string | Cond | Translated titles | `ಹೊಸ ವಿದ್ಯಾರ್ಥಿ ಮೊದಲ ದಿನದ ಪಟ್ಟಿ` |

---

### 6.3 `journey_steps.csv` (8 columns)

Composite key: `journeyId + order`. Orders per `journeyId` must start at `1` with no gaps.

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `journeyId` | string | Yes | Matches `journeys.csv` `id` | `student` |
| 2 | `order` | integer | Yes | Integer >= 1, contiguous per journey | `1` |
| 3 | `locationId` | string | Yes | Must exist in `locations.csv` | `ADM-DESK` |
| 4 | `note_en` | string | No | One-line step guidance | `Verify original certificates.` |
| 5–8 | `note_kn..te` | string | No | Translated step notes | `ಮೂಲ ಪ್ರಮಾಣಪತ್ರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.` |

---

### 6.4 `situations.csv` (10 columns)

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | Unique situation ID | `SIT-HUNGRY` |
| 2 | `isEmergency` | boolean | Yes | `TRUE` or `FALSE` | `FALSE` |
| 3 | `phrases_en` | pipe list | Yes* | English visitor phrases | `I am hungry\|where can I eat` |
| 4–7 | `phrases_kn..te` | pipe list | No | Native-script phrases | `ನನಗೆ ಹಸಿವಾಗಿದೆ\|ಊಟ ಎಲ್ಲಿ` |
| 8 | `phrases_roman` | pipe list | No | Romanised local phrases | `nanage hasivagide\|khana kahan` |
| 9 | `tags` | pipe list | No | Search keywords | `food\|lunch\|canteen` |
| 10 | `locationIds` | pipe list | Yes | Ordered valid `Location.id`s (first = best match) | `CANTEEN-1\|CAFE-1` |

*\*At least one phrase in `phrases_en` or another enabled language is expected.*

---

### 6.5 `ambiguity.csv` (7 columns)

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | Unique group ID | `AMB-LAB` |
| 2 | `terms_en` | pipe list | No | Trigger terms in English | `lab\|laboratory` |
| 3–6 | `terms_kn..te` | pipe list | No | Trigger terms in Indic scripts | `ಲ್ಯಾಬ್\|ಪ್ರಯೋಗಾಲಯ` |
| 7 | `terms_roman` | pipe list | No | Romanised trigger terms | `prayogalaya` |

---

### 6.6 `ambiguity_options.csv` (8 columns)

Composite key: `ambiguityId + order`. Each `ambiguityId` must have **at least 2 options**.

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `ambiguityId` | string | Yes | Matches `ambiguity.csv` `id` | `AMB-LAB` |
| 2 | `order` | integer | Yes | Integer >= 1, contiguous per group | `1` |
| 3 | `locationId` | string | Yes | Must exist in `locations.csv` | `LAB-COMP-B` |
| 4 | `difference_en` | string | Yes | Short distinction (<= 12 words) | `Programming and networking, Block B, first floor` |
| 5–8 | `difference_kn..te` | string | Cond | Translated distinction | `ಪ್ರೋಗ್ರಾಮಿಂಗ್ ಮತ್ತು ನೆಟ್‌ವರ್ಕಿಂಗ್, ಬ್ಲಾಕ್ ಬಿ, ಮೊದಲ ಮಹಡಿ` |

---

### 6.7 `notices.csv` (10 columns)

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | Unique notice ID | `NOT-EXAM-HOURS` |
| 2 | `text_en` | string | Yes | Notice message | `Library open till 9 PM during exams.` |
| 3–6 | `text_kn..te` | string | Cond | Translated notice message | `ಪರೀಕ್ಷೆ ಸಮಯದಲ್ಲಿ ಗ್ರಂಥಾಲಯ ರಾತ್ರಿ 9 ರವರೆಗೆ ತೆರೆದಿರುತ್ತದೆ.` |
| 7 | `startAt` | datetime | Yes | `YYYY-MM-DD HH:mm` (dataset TZ) | `2026-12-08 08:00` |
| 8 | `endAt` | datetime | Yes | `YYYY-MM-DD HH:mm` (`> startAt`) | `2026-12-10 20:00` |
| 9 | `severity` | enum | Yes | `info` or `warning` | `info` |
| 10 | `locationId` | string | No | Empty or valid `Location.id` | `LIB-MAIN` |

---

### 6.8 `emergency.csv` (9 columns)

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | Unique emergency entry ID | `EMG-SECURITY` |
| 2 | `label_en` | string | Yes | Display label | `Campus Security Control Room` |
| 3–6 | `label_kn..te` | string | Cond | Translated label | `ಕ್ಯಾಂಪಸ್ ಭದ್ರತಾ ನಿಯಂತ್ರಣ ಕೊಠಡಿ` |
| 7 | `phone` | string | Yes | Dialable or demo-fake phone | `+91 00000 00001` |
| 8 | `order` | integer | Yes | Integer >= 0 (sort priority) | `1` |
| 9 | `icon` | string | Yes | Icon identifier (e.g., `shield`, `medical`, `ambulance`, `phone`) | `shield` |

---

### 6.9 `overrides.csv` (10 columns)

| # | Column | Type | Req | Allowed Values / Format | Example |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | string | Yes | Unique override ID (recommended: `<date>_<scope>`) | `2026-12-25_all` |
| 2 | `date` | date | Yes | `YYYY-MM-DD` | `2026-12-25` |
| 3 | `scope` | string | Yes | `all` or valid `Location.id` | `all` |
| 4 | `type` | enum | Yes | `closed` or `special` *(matches `OverrideSchema`)* | `closed` |
| 5 | `hours` | timing | Cond | Empty when `closed`; timing grammar (Sec 4) when `special` | `09:00-14:00` |
| 6 | `reason_en` | string | Yes | Reason shown to visitors | `Campus closed for public holiday.` |
| 7–10 | `reason_kn..te` | string | Cond | Translated reason | `ಸಾರ್ವಜನಿಕ ರಜಾದಿನದ ಕಾರಣ ಕ್ಯಾಂಪಸ್ ಮುಚ್ಚಲಾಗಿದೆ.` |

---

## 7. Schema Field -> CSV Column Mapping

*JSON-only files*: `config.json` (and `datasets.json` index) are configured via the Guided Setup Wizard, not CSV.

| Schema / Entity | Schema Field | CSV File & Column(s) | Notes |
| --- | --- | --- | --- |
| `DatasetConfig` | `id`, `name`, `isDemo`, `status`, `languages`, `defaultLanguage`, `timezone`, `supervisor`, `qrBaseUrl` | *(JSON-only)* | Managed in Setup Wizard / Settings |
| `Location` | `id` | `locations.csv` -> `id` | Uppercase hyphenated key |
| `Location` | `category` | `locations.csv` -> `category` | Enum |
| `Location` | `deleted` | `locations.csv` -> `deleted` | `TRUE` / `FALSE` |
| `Location` | `name.<lang>` | `locations.csv` -> `name_en..te` | `_en` required |
| `Location` | `altNames.<lang\|roman>` | `locations.csv` -> `altNames_en..te`, `altNames_roman` | Pipe lists |
| `Location` | `description.<lang>` | `locations.csv` -> `description_en..te` | Optional |
| `Location` | `whereText.<lang>` | `locations.csv` -> `whereText_en..te` | `_en` required |
| `Location` | `tags` | `locations.csv` -> `tags` | Pipe list |
| `Location` | `open24x7` | `locations.csv` -> `open24x7` | `TRUE` / `FALSE` |
| `Location` | `timings.weekly.<day>` | `locations.csv` -> `timings_mon..sun` | Timing grammar |
| `Location` | `contacts[].label.<lang>` | `locations.csv` -> `contacts_label_en..te` | Position-aligned pipe lists |
| `Location` | `contacts[].phone` | `locations.csv` -> `contacts_phone` | Position-aligned pipe list |
| `Location` | `contacts[].email` | *(JSON-only)* | Optional; edited in Admin UI |
| `Location` | `documents[].label.<lang>` | `locations.csv` -> `documents_en..te` | Position-aligned pipe lists |
| `Location` | `documents[].note.<lang>` | *(JSON-only)* | Optional; edited in Admin UI |
| `Location` | `nearbyIds` | `locations.csv` -> `nearbyIds` | Pipe list of `Location.id` |
| `Location` | `reviewedBy.<lang>` | `locations.csv` -> `reviewedBy_kn..te` | `reviewedBy_en` is JSON-only |
| `Location` | `verifiedAt`, `verifiedBy`, `updatedAt` | *(JSON-only)* | Stamped automatically on Publish |
| `Journey` | *(CSV join key)* | `journeys.csv` -> `id`, `journey_steps.csv` -> `journeyId` | Uses `role` when `Journey` has no `id` |
| `Journey` | `role` | `journeys.csv` -> `role` | Enum |
| `Journey` | `title.<lang>` | `journeys.csv` -> `title_en..te` | `_en` required |
| `JourneyStep` | `order`, `locationId`, `note.<lang>` | `journey_steps.csv` -> `order`, `locationId`, `note_en..te` | Joined by `journeyId` |
| `Situation` | `id`, `isEmergency`, `tags`, `locationIds` | `situations.csv` -> `id`, `isEmergency`, `tags`, `locationIds` | `locationIds` ordered |
| `Situation` | `phrases.<lang\|roman>` | `situations.csv` -> `phrases_en..te`, `phrases_roman` | Pipe lists |
| `AmbiguityGroup` | `id`, `terms.<lang\|roman>` | `ambiguity.csv` -> `id`, `terms_en..te`, `terms_roman` | Parent table |
| `AmbiguityOption` | `locationId`, `difference.<lang>` | `ambiguity_options.csv` -> `ambiguityId`, `order`, `locationId`, `difference_en..te` | Min 2 options per group |
| `Notice` | `id`, `text.<lang>`, `startAt`, `endAt`, `severity`, `locationId` | `notices.csv` -> `id`, `text_en..te`, `startAt`, `endAt`, `severity`, `locationId` | Local TZ -> ISO-8601 |
| `EmergencyContact` | `id`, `label.<lang>`, `phone`, `order`, `icon` | `emergency.csv` -> `id`, `label_en..te`, `phone`, `order`, `icon` | Flat 1:1 mapping |
| `Override` | `id`, `date`, `scope`, `type`, `hours`, `reason.<lang>` | `overrides.csv` -> `id`, `date`, `scope`, `type`, `hours`, `reason_en..te` | `type`: `closed \| special` |

---

## 8. Validation Errors and Warnings Catalogue

The importer separates **blocking Errors** (prevent saving that row/file) from **Warnings** (row can be imported, surfaced to admin before Publish).

### 8.1 Blocking Errors
- **File / Header**:
  - `missing required column "whereText_en" in locations.csv`
  - `locations.csv contains 0 data rows`
- **Row Keys & References**:
  - `row 4: invalid id "lib_main" (must match ^[A-Z0-9]+(-[A-Z0-9]+)*$)`
  - `row 8: duplicate id "LIB-MAIN" (first seen at row 3)`
  - `row 5: unknown category "canteen" (expected academic, admin, food, medical, hostel, gate, sports, transport, facility, or other)`
  - `row 6: nearbyId "CANTEEN-9" does not exist in dataset locations`
  - `row 3: journeyId "postgrad" not found in journeys.csv`
  - `row 4: journey "student" step order expected 3, got 4 (gaps are not allowed)`
  - `row 2: ambiguity group "AMB-LAB" has only 1 option (at least 2 required)`
  - `row 7: locationId "UNKNOWN-LOC" does not exist`
- **Booleans, Dates, Times**:
  - `row 9: invalid boolean "maybe" in open24x7 (expected TRUE or FALSE)`
  - `row 14: closing time before opening time`
  - `row 15: opening and closing time cannot be equal ("09:00-09:00")`
  - `row 16: overlapping intervals on Monday ("09:00-13:00;12:30-17:00")`
  - `row 3: invalid date "08/12/2026" (must be YYYY-MM-DD)`
  - `row 4: endAt ("2026-12-08 09:00") must be after startAt ("2026-12-08 17:00")`
  - `row 5: hours must be empty when override type is "closed"`
- **Required Text & Alignment**:
  - `row 11: missing required English text in name_en`
  - `row 12: literal pipe "|" inside quoted value is not allowed`
  - `row 5: contacts_label_en has 2 items but contacts_phone has 1`

### 8.2 Non-Blocking Warnings
- **Encoding & Header**:
  - `file is missing UTF-8 BOM; Indic text may be corrupted if saved in ANSI`
  - `unknown column "notes_extra" ignored`
  - `column "name_ta" ignored because "ta" is not enabled in this dataset`
- **Translation Coverage (Summary & Row-Level)**:
  - `12 locations have no Tamil name`
  - `3 locations have no Hindi whereText`
  - `row 19: description_ta is empty (translation missing)`
- **List Alignment & Data Hygiene**:
  - `row 5: documents_kn has 2 items while documents_en has 3`
  - `row 10: midnight-crossing span "18:00-11:00" exceeds 16 hours; verify closing time`
  - `row 22: phone number "9.18E+11" looks like Excel scientific notation; format column as Text`
  - `row 28: field whereText_en contains "TODO-VERIFY" and must be verified before publishing`
- **Collision Summary**:
  - `4 existing draft locations match imported IDs (set to Skip by default; switch to Update to overwrite)`
