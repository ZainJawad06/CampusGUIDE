# User Portal Screens (Prompt 4)

All user-facing screens are exported as **default components** and wired into the existing dataset-scoped route wrappers (`HomePage`, `SearchPage`, `ChecklistPage`, `LocationPage`, `EmergencyPage`, `PrivacyPage`).

## Route Mapping

| Screen                                           | Default Export File                     | Route Path                                                           |
| ------------------------------------------------ | --------------------------------------- | -------------------------------------------------------------------- |
| Home (with first-run `LanguageChooser`)          | `src/features/user/Home.tsx`            | `/c/:datasetId`                                                      |
| Search (with `DidYouMean`, `NoResult`, voice)    | `src/features/user/Search.tsx`          | `/c/:datasetId/search`                                               |
| First-Day Checklist (with `CarryCard` accordion) | `src/features/user/Checklist.tsx`       | `/c/:datasetId/checklist/:role?`                                     |
| Location Card (QR landing page)                  | `src/features/user/LocationCard.tsx`    | `/c/:datasetId/l/:locationId`                                        |
| Emergency Panel (offline-cached)                 | `src/features/user/Emergency.tsx`       | `/c/:datasetId/emergency`                                            |
| More & Privacy Note                              | `src/features/user/More.tsx`            | `/c/:datasetId/privacy` (add `/c/:datasetId/more` alias in Prompt 5) |
| First-run Language Chooser (embedded)            | `src/features/user/LanguageChooser.tsx` | Shown inline on first visit / from `More`                            |
| Feedback Bottom Sheet                            | `src/features/user/FeedbackSheet.tsx`   | Mounted by `LocationCard`, `Search`, `More`                          |
| Component & Artefact Dev Gallery                 | `src/features/user/DevGallery.tsx`      | Route-less (import manually to inspect all components)               |

## Prompt 5 Handoff Notes

1. Merge `src/features/user/i18n-additions.json` into `src/i18n/locales/{en,kn,hi,ta,te}.json`.
2. Wire `src/features/user/services/outbox.ts` (`// TODO P5`) to `dataService.submitFeedback` and `dataService.logSearch`.
3. Optionally register `/c/:datasetId/more` in `src/app/router.tsx` (lazy-loaded) and remove the legacy top header/footer from `src/app/layout.tsx` once admin/user layouts are separated.
4. Self-host Newsreader, Courier Prime, and Indic Noto Serif fonts from `src/styles/fonts.css` for offline PWA support.
