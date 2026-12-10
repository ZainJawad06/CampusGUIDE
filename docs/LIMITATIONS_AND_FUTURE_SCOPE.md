# Limitations & Future Scope

## Known Limitations (Honest Assessment for Report & Viva)

1. **Voice Search Browser & Network Dependence:**
   - The Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) relies on vendor cloud recognizers and requires HTTPS plus an active internet connection in most browsers.
   - Recognition accuracy for Kannada (`kn-IN`), Hindi (`hi-IN`), Tamil (`ta-IN`), and Telugu (`te-IN`) varies significantly across Chrome Android, Chrome Desktop, and Safari iOS; Safari iOS may only expose English or omit Indic packs. Visitors can always type instead without losing functionality.
2. **Client-Clock Dependence for Open/Closed Badges:**
   - Open/closed badges, "closing soon", and daily/date overrides (`src/lib/hours/index.ts`) evaluate against the visitor's **device clock** converted to the campus timezone (`Asia/Kolkata`). If a visitor's phone clock is set wildly wrong offline, live open/closed labels will reflect that local clock.
3. **Translation Review Status:**
   - UI strings (`165` i18n keys) and `demo` campus dataset records contain seeded Kannada, Hindi, Tamil, and Telugu translations that require native-speaker verification before printing QR codes (`HOSTEL-OFFICE.description.ta` is intentionally blank to demonstrate missing-translation auditing).
4. **Firebase Spark (Free-Tier) Constraints:**
   - Staying on Spark with zero Cloud Functions means anonymous `search_log` entries append individual `count: 1` documents (aggregated client-side inside `SearchLogPage.tsx`), because Firestore rules block public reads/updates to prevent abuse.
   - Client-side feedback throttling (`30` seconds via `localStorage`) and honeypot fields deter accidental spam, but determined automated abuse without App Check enabled would be constrained primarily by Spark daily write quotas (50K reads / 20K writes / 20K deletes per day).
5. **No Real-Time Crowd or Queue Telemetry:**
   - CampusGuide shows verified static timings, break windows, and manual supervisor overrides (`overrides.json`), not live queue lengths or seat occupancy.
6. **Limited Accessibility Filtering Today:**
   - While cards follow WCAG 2.1 AA contrast, keyboard navigation, and 200% zoom, location schemas do not yet filter specifically by step-free/elevator/wheelchair routes.
7. **Verification Environment Gaps:**
   - Automated emulator suites (`npm run test:rules`, `npm run test:integration`) did not run on this Windows host due to missing JDK/Java, and physical phone checks (airplane mode, printed QR scan in dim light, NVDA/TalkBack/VoiceOver, Indic voice matrix) remain **MANUAL**.

---

## Future Scope

1. **Crowd / Queue Status with Automatic Expiry:** Optional lightweight Supervisor/desk-staff toggle (e.g., "Busy now — expires in 45 min") stored in overrides with TTL expiry timestamps.
2. **Physical Accessibility Filters & Attributes:** Add structured `wheelchairAccessible`, `hasLift`, `groundFloor`, and `tactileSignage` badges and a "Step-free places" filter chip on Search and Home.
3. **Full Translation Trust Attribution (`ReviewedBy`):** Surface department & native-reviewer stamps on every card, checklist, and notice once institutional sign-offs complete.
4. **Actionable Analytics & Feedback Triage:** Expand the WP4 feedback summary dashboard with exportable weekly reports, resolution timelines, and one-click "Jump to draft editor" links on flagged fields.
5. **Interactive Lightweight SVG Campus Floor/Zone Maps:** Embed lightweight Paper & Ink building-zone locator diagrams (precached offline as vector SVGs) without heavy third-party map SDKs.
6. **Scheduled Reminder / CI Snapshot Sync:** Automate nightly GitHub Actions running `validate:data -- --strict`, `check:i18n`, emulator rule tests (in Ubuntu CI with Java), and Lighthouse CI.
