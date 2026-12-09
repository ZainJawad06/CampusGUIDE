# CSV Round-Trip Report (`public/data/demo`)

Verified in `tests/csv/csvLibrary.test.ts` (Milestone `3B-1`).

## Summary
- **JSON -> CSV (`serializeDatasetToCsvTexts`)**: Exact match against all 9 files in `public/data/demo/csv/*.csv` (`locations.csv`, `journeys.csv`, `journey_steps.csv`, `situations.csv`, `ambiguity.csv`, `ambiguity_options.csv`, `notices.csv`, `emergency.csv`, `overrides.csv`) with UTF-8 BOM and CRLF line endings.
- **CSV -> JSON (`mapDatasetCsvsToRecords`)**: Exact deep-equal match against all 7 JSON files in `public/data/demo/*.json` after the two documented normalizations below.
- **`sample-college`**: Has no `csv/` folder in the repository (only JSON files), so round-trip CSV tests apply to `demo` and synthetic/exported sets.

## Data Mismatch / Normalizations Observed (for Prompt 2)

1. **`public/data/demo/locations.json` — `HOSTEL-OFFICE.description.ta`**
   - **Observed**: `description` object contains an explicit empty string `"ta": ""` (`{ en, kn, hi, ta: "", te }`).
   - **CSV Representation**: `description_ta` cell is blank in `public/data/demo/csv/locations.csv`.
   - **Why they differ**: The CSV importer omits blank optional language keys (`{ en, kn, hi, te }`) instead of storing empty string keys (`""`), matching all other optional `L10n` fields in the dataset.
   - **Proposed Prompt 2 Fix (optional)**: Omit `"ta": ""` from `HOSTEL-OFFICE.description` in `public/data/demo/locations.json` (not edited here per Prompt 3 boundary rules).

2. **`Location.updatedAt` (JSON-only metadata)**
   - **Observed**: `public/data/demo/locations.json` carries `"updatedAt": "2026-12-08T00:00:00.000Z"`, which is not a CSV column in `docs/data/CSV_FORMAT_SPEC.md`.
   - **Normalisation**: `mapLocationsCsv` accepts `defaultUpdatedAt` (defaulting to current ISO time at import).
