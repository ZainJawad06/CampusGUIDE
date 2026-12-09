# Prompt 3 Manual Verification Guide (Sessions 3A & 3B)

These manual browser checks complement the automated unit, Firestore rules, CSV round-trip, and emulator integration tests.

## Prerequisites (Local Emulators)

1. Terminal 1 — start Auth, Firestore, Hosting, and UI emulators:
   ```bash
   npm run emulators
   ```
   Emulator UI is available at `http://127.0.0.1:4000`.
2. Terminal 2 — seed the demo and sample datasets into the emulator and create test admin accounts:
   ```bash
   npm run seed:emulator -- --dataset all --allow-todo-verify --publish-valid
   npm run create:admin -- --create-auth --password password123 --name "Demo Supervisor" --email sup@example.invalid --dataset demo --role supervisor
   npm run create:admin -- --create-auth --password password123 --name "Demo Editor" --email ed@example.invalid --dataset demo --role editor
   ```
3. Terminal 2 — start the Vite dev server connected to the emulators:
   ```bash
   npm run dev:emu
   ```

## Check 1 — Live Publish Update Without Reload

1. Open Browser Tab A to `http://localhost:5173/dev/live/demo`.
   - Confirm `Source` reads `live`, and note the `Locations` version (e.g. `v1`).
2. Open Browser Tab B to `http://localhost:5173/admin/login` and sign in as `sup@example.invalid` / `password123`.
3. Open **Demo College -> Locations**, select `GATE-MAIN`, edit a field (e.g. add a tag or adjust `description`), and click **Save Draft**.
   - Check Tab A: `Locations` version must still be `v1` (drafts never leak to live).
4. In Tab B, open **Publish**, review the diff summary and `TODO-VERIFY` warning, tick **"I understand..."**, and click **Publish Live Bundles**.
5. Switch to Tab A (do **not** refresh): within ~1–2 seconds, `Locations` version increments to `v2` and the subscription log records the live update.

## Check 2 — Live Update on a Phone (Optional LAN Check)

1. Run `npm run dev:emu -- --host` (or serve via Hosting emulator on LAN if configured) and open `http://<your-lan-ip>:5173/dev/live/demo` on a phone on the same Wi-Fi.
2. Publish a location edit from the desktop Admin Portal and confirm the phone updates without refreshing.

## Check 3 — DevTools Offline Reload (IndexedDB Cache Fallback)

1. Load `http://localhost:5173/dev/live/demo` once while emulators are running so Firestore's persistent multi-tab IndexedDB cache populates.
2. Open **Chrome DevTools -> Network** and set throttling to **Offline**.
3. Reload `http://localhost:5173/dev/live/demo`.
4. Confirm the page loads without throwing an error screen, showing `Source: cache` (or `bundled` if IndexedDB was cleared).

## Check 4 — Blocked Firestore (Bundled JSON Fallback)

1. In **Chrome DevTools -> Network -> Network request blocking**, add a pattern `*127.0.0.1:8080*` (or `*firestore.googleapis.com*` on production).
2. Open a fresh Incognito window (empty IndexedDB cache) to `http://localhost:5173/dev/live/demo`.
3. Wait up to 4 seconds (the configurable fallback timeout): confirm the page serves the bundled dataset cleanly with `Source: bundled` and all 31 demo locations present.

## Check 5 — Role Isolation & TODO-VERIFY Guard

1. Sign in as `ed@example.invalid`:
   - Confirm **Publish** and **Members** do not appear in the sidebar or dashboard.
   - Confirm navigating directly to `/admin/d/demo/publish` shows **Access Denied**.
   - Confirm `/admin/d/sample-college` shows **Access Denied**.
2. Sign in as `sup@example.invalid` and inspect `demo` vs `sample-college`:
   - `demo` allows Publish after checking the `TODO-VERIFY` acknowledgement box.
   - If any field in a non-demo dataset contains `TODO-VERIFY`, Publish is blocked with a red error and disabled button.

## Check 6 — CSV UTF-8 Round-Trip & Excel Hazard Detection (3B)

1. Open **Export** (`/admin/d/demo/export`), select **Published (live bundles)**, click **Prepare Export Files**, and download `locations.csv`.
2. Open the downloaded file in Microsoft Excel (or LibreOffice Calc) via **Data -> From Text/CSV** with encoding `65001: Unicode (UTF-8)`, make a harmless text edit (keeping Kannada/Hindi/Tamil/Telugu columns intact), and save as **CSV UTF-8 (Comma delimited) (*.csv)**.
3. Upload the saved file in **CSV Import** (`/admin/d/demo/import`):
   - Confirm Kannada/Hindi/Tamil/Telugu text previews cleanly without mojibake, and only your edited row shows status `update` while all unmodified rows show `unchanged`.
4. To verify hazard detection: create a test CSV with a swapped interval like `17:00-09:00` at row 14 or ANSI-corrupted bytes, upload it, and confirm:
   - Encoding warning appears instead of silent corruption, and row 14 shows `closing time before opening time`.

## Check 7 — Setup Wizard & QR Poster Printing (3B)

1. Open **Setup Wizard** (`/admin/d/demo/setup`): confirm `Setup N% complete` matches the Dashboard percentage, mark an optional step (`overrides` or `situations`) as **not applicable**, reload the page, and confirm the flag persists in `wizard/state`.
2. Open **QR Sheet** (`/admin/d/demo/qr-sheet`):
   - While `qrBaseUrl` is `https://example.invalid/...`, confirm the red **"Do not print: the real domain is not set"** banner appears and the Print button is disabled.
   - Update `qrBaseUrl` in **Settings** to a real HTTPS URL and **Publish**, then return to **QR Sheet**: confirm the Print button enables, QR size stays >= 4.0 cm, and English + Kannada (or chosen local language) captions render clearly in Print Preview / Save as PDF.
