# Bundled Campus Datasets

This directory holds static JSON datasets bundled with the app and served from `/data/...`.

## Layout

- `datasets.json` — Index of bundled datasets (`[{ id, status, isDemo }]`).
- `<datasetId>/` — Isolated folder for each dataset:
  - `config.json` — Dataset configuration (`id`, `name`, `isDemo`, `status`, `languages`, `defaultLanguage`, `timezone`, `supervisor`, `qrBaseUrl`).
  - `locations.json` — Campus places with permanent uppercase IDs.
  - `journeys.json` — Role-based first-day step sequences (`student`, `parent`, `visitor`, `applicant`).
  - `situations.json` — Intent phrases mapped to ordered `locationIds`.
  - `ambiguity.json` — Ambiguous terms mapped to multiple candidate locations.
  - `notices.json` — Active or scheduled campus notices.
  - `emergency.json` — Emergency contacts ordered by priority.
  - `overrides.json` — Date-specific closures or special hours.

## Rules

1. **Permanent IDs**: Once a location `id` (e.g., `GATE-MAIN`, `ADM-OFFICE`) is assigned and printed on QR signage, **never change or reuse it**. Mark removed places with `"deleted": true` instead of deleting their ID.
2. **Never invent facts**: Never guess or fabricate phone numbers, office timings, or document requirements. All real campus data must be entered and verified by the institution. Demo datasets must use clearly fictional values (such as `+91-00000-00000`).
3. **Dataset isolation**: Datasets never share or cross-reference IDs across `<datasetId>` boundaries.
4. **Validation**: Always run `npm run validate:data` after editing any file here.
