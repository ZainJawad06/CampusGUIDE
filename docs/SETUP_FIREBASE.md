# Firebase Setup Checklist (Manual Steps)

Use this checklist when setting up the real Firebase project (Spark free plan). For local development and testing in Sessions 3A/3B, the local Firebase Emulators are sufficient and do not require a real Firebase project.

## 1. Install Prerequisites

1. **Node.js**: Node 20+ (this repo uses Node v24.x).
2. **Java**: JDK 21+ (required to run the Firestore emulator; verified locally on Java 27).
3. **Firebase CLI**: Installed as a project dev dependency (`firebase-tools`); run via `npx firebase` or the npm scripts.
4. Install project packages:
   ```bash
   npm install
   ```

## 2. Create the Firebase Project (Spark Free Plan)

1. Open [Firebase Console](https://console.firebase.google.com/) and create a new project (keep it on the **Spark** free plan; no Blaze plan or Cloud Functions are needed).
2. In **Project settings -> Your apps**, register a **Web app**.
3. Copy `.env.example` to `.env.local` (`.env.local` is gitignored — never commit it) and fill in the `VITE_FIREBASE_*` keys:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - Set `VITE_USE_EMULATORS=false` and `VITE_DEV_FAKE_AUTH=false` for real project testing.

## 3. Enable Auth, Firestore, and Hosting

1. **Authentication**: Enable **Sign-in method -> Email/Password**. (Keep self-sign-up disabled in the app; admins are added manually.)
2. **Firestore Database**: Create database in **Production mode** in your chosen region (e.g., `asia-south1`).
3. **Hosting**: Enable Firebase Hosting in the console.

## 4. Connect Firebase CLI Locally

1. Authenticate CLI:
   ```bash
   npx firebase login
   ```
2. Set your real project alias in `.firebaserc` (do not commit personal/secret keys; `.firebaserc` holds only the project ID).

## 5. Create the First Platform Owner Account

1. In Firebase Console -> **Authentication -> Users**, click **Add user** and create the Platform Owner account with email and password.
2. Copy the newly created user's **UID**.

## 6. Create the `admins/{uid}` Document for the Platform Owner

Run this only when targeting production explicitly (`--prod` and `--confirm-project <projectId>`, with `GOOGLE_APPLICATION_CREDENTIALS` pointing to a local service-account key stored outside the repo, never committed):

```bash
npm run bootstrap:owner -- --prod --confirm-project <projectId> --uid <UID> --name "<Full Name>" --email "<email>"
```

Or create the document manually in the Firestore Console at path `admins/<UID>` with these exact fields:

- `name` (string): Owner's display name
- `email` (string): Owner's email address
- `active` (boolean): `true`
- `isPlatformOwner` (boolean): `true`
- `createdAt` (timestamp): server timestamp (or ISO timestamp)
- `createdBy` (string): `"bootstrap"` (or `<UID>`)

## 7. Adding Supervisors and Editors Later

1. In Firebase Console -> **Authentication -> Users**, create the staff member's email/password account and copy their **UID**.
2. In the CampusGuide Admin Portal:
   - Platform Owner adds the global admin record at `/admin/platform/admins` (or Supervisors add an Editor directly to their dataset at `/admin/d/:datasetId/members`, which creates the `admins/{uid}` record with `isPlatformOwner: false, active: true` if it doesn't exist yet and creates `datasets/{datasetId}/members/{uid}`).

## 8. Verify Spark Plan Quotas Before Launch

Before launch, check current Firebase Spark plan limits in the Firebase Console (**Usage and billing**):
- Master Plan baseline expectation: roughly **50,000 Firestore reads/day** and **20,000 writes/day**.
- Because CampusGuide publishes one bundle document per content type (`live_bundles/*`) instead of one document per location, a visitor session consumes ~8 document reads instead of ~100+.

## 9. Optional: Enable Firebase App Check (Spam Protection)

CampusGuide ships with App Check **disabled by default** (`VITE_ENABLE_APP_CHECK=false`) so demos, local emulators, and Spark projects without reCAPTCHA work out of the box. To enable App Check in production:
1. In Google Cloud / reCAPTCHA Admin, register a **reCAPTCHA v3** site key for your production Firebase Hosting domain (and custom domain, if any).
2. In Firebase Console -> **App Check -> Apps**, register your Web app with the reCAPTCHA v3 secret key (Spark plan supports reCAPTCHA v3; do not enforce until tested).
3. In `.env.local` (never committed), set:
   - `VITE_ENABLE_APP_CHECK=true`
   - `VITE_FIREBASE_APP_CHECK_SITE_KEY=<your-recaptcha-v3-site-key>`
4. Rebuild and deploy, verify valid tokens appear in App Check metrics, and only then click **Enforce** on Cloud Firestore in the Firebase Console.

## Local Emulator Ports

Configured in `firebase.json`:
- Auth Emulator: `127.0.0.1:9099`
- Firestore Emulator: `127.0.0.1:8080`
- Hosting Emulator: `127.0.0.1:5000`
- Emulator UI: `http://127.0.0.1:4000`

Start emulators with:
```bash
npm run emulators
```
And in a second terminal, start the Vite app against emulators:
```bash
npm run dev:emu
```
