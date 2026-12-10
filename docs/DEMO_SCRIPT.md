# CampusGuide Live Demo Script (5–7 Minutes)

> **Pre-demo checklist (30 min before):** Verify `VITE_DATA_SOURCE=firebase` works on Wi-Fi, open **Phone/Emulator (User Portal)** and **Laptop (Admin Portal)** side by side, and ensure `public/data/demo/*.json` is freshly exported in case Wi-Fi drops.

---

## Step 1 — First-Visit Multilingual Experience (0:00 – 1:00)

1. Open `/` on the phone. Show the **Language Chooser** in English, Kannada, Hindi, Tamil, and Telugu.
2. Select **Kannada** (or keep English and toggle later via the footer/More tab). Notice all UI labels, typography, and dataset names switch without page reload, saved strictly to `localStorage`.
3. Point out the Home **TearCalendar**, **Role Tiles** (`New Student`, `Parent / Visitor`, `Transfer / Applicant`), and top search bar.

## Step 2 — Natural-Language Situations & Disambiguation (1:00 – 2:30)

Type (or tap the **Mic** icon if online in Chrome) these four exact phrases in `/search`:

1. **`"my parents are waiting"`**
   - Triggers a **Situation** outcome (`Visitor Waiting & Reception`, highlighting Parent/Visitor waiting lounge, Main Gate, and active open/closed badges).
2. **`"I feel dizzy"`**
   - Triggers an **Emergency Situation** card (`urgent` banner, direct link to `MED-ROOM` / Medical Room + prominent Emergency panel callout).
3. **`"lab"`**
   - Triggers the **Did-You-Mean** ambiguity selector (`Computer Lab — Block B`, `Chemistry Lab — Block C`, `Physics Lab`) so visitors never guess which lab to walk to.
4. **`"I lost my ID"`**
   - Triggers the Lost & Found / ID Card Replacement situation showing both the **What to Carry** document list and Security Office / ID Card Desk contacts.

Also show a **zero-result search** (e.g., `"swimming pool"`), explaining that `sanitizeForLog()` strips any phone numbers or emails before writing anonymously to `search_log`.

## Step 3 — QR Landing Card & First-Day Checklist (2:30 – 3:30)

1. Tap **Library** (`LIB-MAIN`) or navigate directly to `/c/demo/l/LIB-MAIN` (simulating scanning a campus QR sticker).
2. Show the mobile card order: **Open/Closed Stamp**, **Verified Postmark**, **Notices**, **What to Carry**, **Tap-to-Call Contacts**, **Description**, **Nearby Places**, and **"Report a problem"** (`FeedbackSheet`, 300-char cap, honeypot, 30s throttle).
3. Open **Checklist** -> pick **New Student**, tick 2 steps, reload the page to prove ticks persist offline on the device.

## Step 4 — Live Update Moment: Admin Publish -> Phone Updates Without Reload (3:30 – 5:00)

1. Keep the phone open on **Main Library (`/c/demo/l/LIB-MAIN`)**.
2. On the laptop, open `/admin/d/demo/locations`, select **`LIB-MAIN`**, update a timing or note, save draft, and switch to **Publish**.
3. Show the **Publish Summary Dialog** (changed count, missing translations count per language, validation check) and click **Confirm Publish**.
4. **Look back at the phone:** within 1–3 seconds, `LIB-MAIN` updates live via Firestore `onSnapshot` **without refreshing the page**, and the Home/Card footer updates `"Data updated <time>"`.

## Step 5 — Offline / Airplane-Mode Resilience & Emergency Panel (5:00 – 6:15)

1. Toggle **Airplane Mode** (or DevTools -> Network -> **Offline**) on the phone.
2. Point out the footer switches cleanly to **"Offline copy"**.
3. Open **Search** (`"canteen"`) -> instant response from cached/precached data.
4. Tap the **red floating Emergency Wax Seal** (or go to `/c/demo/emergency`) -> show instant tap-to-call `tel:` emergency numbers rendered directly from app-shell / local cache with zero network calls.

## Step 6 — Physical QR Scan Moment (6:15 – 7:00)

1. Show the printable A4 QR sheet in `/admin/d/demo/qr-sheet` (error correction level Q, 4–6 cm print box, English + local-language name).
2. Scan a printed `/c/demo/l/GATE-MAIN` sticker with a phone camera -> opens the exact Gate card directly via SPA deep-link rewrite.

---

## Fallback Plan if Live Network / Wi-Fi Fails During Demo

1. **Bundled PWA fallback:** Keep the demo phone loaded once before entering the room so Workbox (`sw.js`) and IndexedDB already hold all routes, fonts, and JSON bundles. The entire user walkthrough (Steps 1–3 & 5) works offline identically, showing `"Offline copy"`.
2. **Local Vite Preview backup:** Keep `npm run build && npm run preview` ready on the laptop (`http://localhost:4173`) to demonstrate search, checklists, offline emergency panel, and QR sheets even with zero internet.
3. **Screenshots / Recorded backup:** Capture 4 screenshots beforehand (Home in Kannada, `MED-ROOM` urgent situation, Admin Publish dialog, QR A4 sheet) in case projector or school Wi-Fi blocks Firestore WebSockets.
