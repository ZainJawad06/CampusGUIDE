# Accessibility Checklist (WCAG 2.1 AA — `A11Y_CHECKLIST.md`)

**Target:** WCAG 2.1 Level AA across all user and admin routes in English (`en`), Kannada (`kn`), Hindi (`hi`), Tamil (`ta`), and Telugu (`te`).

---

## 1. Automated `axe-core` Results

Executed via `tests/a11y/axeRoutes.test.tsx` (`npx vitest run tests/a11y/axeRoutes.test.tsx`):
- **User routes tested in all 5 languages (`en`, `kn`, `hi`, `ta`, `te`):**
  - `/c/demo` (Home)
  - `/c/demo/l/LIB-MAIN` (Location Card / QR landing)
  - `/c/demo/checklist/student` (First-day Checklist)
  - `/c/demo/search` (Search)
  - `/c/demo/emergency` (Emergency Panel)
  - `/c/demo/more` (More & Privacy)
- **Admin routes tested:** `/admin/login`, `/admin/d/demo` (Dashboard)
- **Violations:** **0 critical, 0 serious** across all 32 route/language renders.
- **Issue caught and fixed during WP6:** Home header `TearCalendar` wrapper previously had `aria-label={dateLine}` on a roleless `<div>` (`aria-prohibited-attr`); changed to `aria-hidden="true"` because the full date is already rendered right below in `.pi-date-line`.

---

## 2. Colour Contrast Verification (Paper & Ink Palette)

| Text / Background Pair | Foreground | Background | Ratio | Status |
|---|---|---|---:|---|
| Cream text on Navy linen | `--cream-text` (`#f3ebdd`) | `--navy-900` (`#0e1f33`) | **14.05:1** | PASS (AAA) |
| Cream muted on Navy linen | `--cream-muted` (`#c8c1b4`) | `--navy-900` (`#0e1f33`) | **9.30:1** | PASS (AAA) |
| Terracotta date line on Navy | `--terracotta-on-navy` (`#e07b62`) | `--navy-900` (`#0e1f33`) | **5.69:1** | PASS (AA) |
| Ink on Cream paper | `--ink` (`#1c2233`) | `--paper` (`#efe8d9`) | **12.98:1** | PASS (AAA) |
| Muted ink on Cream paper | `--ink-muted` (`#5b554a`) | `--paper` (`#efe8d9`) | **6.05:1** | PASS (AA) |
| Muted ink on Soft paper | `--ink-muted` (`#5b554a`) | `--paper-soft` (`#f3ede0`) | **6.33:1** | PASS (AA) |
| Terracotta ink on Paper | `--terracotta-ink` (`#a63d26`) | `--paper` (`#efe8d9`) | **5.19:1** | PASS (AA) |
| Olive ink on Paper (Open stamp) | `--olive-ink` (`#4a5718`) | `--paper` (`#efe8d9`) | **6.45:1** | PASS (AA) |
| Ochre ink on Paper (Closing soon) | `--ochre-ink` (`#82570e`) | `--paper` (`#efe8d9`) | **5.19:1** | PASS (AA) |
| Ink on Taupe gradient | `--ink-on-taupe` (`#2e2b26`) | `--taupe-300` (`#b9b3a5`) | **6.75:1** | PASS (AA) |
| Navy 700 on Taupe gradient | `--navy-700` (`#1b2a4a`) | `--taupe-300` (`#b9b3a5`) | **6.81:1** | PASS (AA) |
| Soft paper on Navy 700 | `--paper-soft` (`#f3ede0`) | `--navy-700` (`#1b2a4a`) | **12.19:1** | PASS (AAA) |
| Cream text on Terracotta fill | `--cream-text` (`#f3ebdd`) | `--terracotta` (`#ad4027`) | **5.01:1** | PASS (AA — darkened from `#c4543a` 3.79:1 in WP6) |

---

## 3. Structural, Keyboard & Interaction Checks

| Criterion | Implementation / Verification | Status |
|---|---|---|
| Skip to content | `<a href="#main-content" className="sr-only focus:not-sr-only ...">` in `UserLayout` | PASS |
| Visible focus ring | `2px solid var(--cream-text)` on navy; `2px solid var(--navy-700)` on paper/admin | PASS |
| Focus trapping & restore | `useDialogFocusTrap` in `FeedbackSheet` and `PublishPage` confirm modal (Tab/Shift+Tab wrap, Escape closes, restores trigger focus) | PASS |
| Icon-only control labels | Back chevron (`aria-label`), close (`aria-label`), voice mic (`aria-label` + `aria-pressed`), emergency seal (`aria-label`), search submit (`aria-label`) | PASS |
| Decorative SVGs | All artefact icons (`ArtefactFrame`) carry `aria-hidden="true"` unless conveying status | PASS |
| Live announcements | `aria-live="polite"` on DemoBanner, offline footer status, PwaUpdateToast, and `role="alert"` on form validation errors | PASS |
| Language attributes | `document.documentElement.lang` updated via `applyDocumentLanguage`; per-block `lang={language}` / `lang={code}` on multilingual cards and admin `L10nField` tabs | PASS |
| Minimum 44px targets | `.pi-btn` (48px), `.pi-chip` (44px), `.pi-voice-btn` (44px), bottom nav items (56px), emergency seal (56px), search submit (44px) | PASS |
| 200% text zoom & 360px | `overflow-x: clip`, `min-width: 0`, `break-words`, flexible `min-height` (no fixed heights clipping text) | PASS (verified in Chrome layout; device zoom MANUAL) |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` disables all transitions/animations in `src/styles/components.css` | PASS |

---

## 4. Screen Reader Flow (**MANUAL** Verification Steps)

Test on **TalkBack (Chrome Android)** and **VoiceOver (Safari iOS)** before final presentation:

1. **Language chooser:** Open `/` in a fresh private tab. Verify TalkBack/VoiceOver reads `"choose your language"`, announces each language button with native name + English caption, and moves focus cleanly to the Home headline after selection.
2. **Search for `"I feel dizzy"`:** Navigate to Search, focus the search input, type `"I feel dizzy"`, and submit. Confirm the screen reader announces the urgent emergency banner (`"Need urgent help?"`) first, followed by `"Campus Medical Room"` (`tel:` link clearly labeled `"Call Campus Medical Room"`).
3. **Open location card:** Activate `"Campus Medical Room"`. Verify landmarks (`header`, `main`, `nav`), status stamp + full timing caption, `"what to carry"` checklist, and `"Verified on ..."` postmark read in logical top-to-bottom order without reading decorative SVGs.
4. **Emergency panel tap-to-call:** Activate the floating `"Emergency"` seal button from any screen. Confirm focus lands on the Emergency panel heading, `"Works offline"` note is announced, and every emergency contact `"Call +91 ..."` button launches the device dialer cleanly.
