# CampusGuide

Multilingual campus information web application for students, parents, visitors, and applicants. Supports multiple isolated campus datasets, Firebase Auth & Firestore backend with a three-tier fallback chain (`live -> cache -> bundled`), role-scoped admin portal (`/admin/*`), and self-hosted multilingual typography (`en`, `kn`, `hi`, `ta`, `te`).

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Validate bundled campus datasets:
   ```bash
   npm run validate:data
   ```
3. Run locally with mock bundled data (no Firebase required):
   ```bash
   cp .env.example .env
   npm run dev
   ```
4. Run locally with Firebase Emulators (Auth, Firestore, Hosting, Emulator UI):
   - Terminal 1:
     ```bash
     npm run emulators
     ```
   - Terminal 2 (seed data & create a local supervisor/editor, then start Vite):
     ```bash
     npm run seed:emulator -- --dataset all --allow-todo-verify --publish-valid
     npm run create:admin -- --create-auth --password password123 --name "Demo Supervisor" --email sup@example.invalid --dataset demo --role supervisor
     npm run dev:emu
     ```

### Emulator Ports (`firebase.json`)

- **Auth Emulator**: `127.0.0.1:9099`
- **Firestore Emulator**: `127.0.0.1:8080`
- **Hosting Emulator**: `127.0.0.1:5000`
- **Emulator UI**: `http://127.0.0.1:4000`

## Scripts

- `npm run dev` — Start Vite development server
- `npm run dev:emu` — Start Vite development server in `emulator` mode (`.env.emulator`)
- `npm run emulators` — Start Firebase Auth, Firestore, Hosting, and UI emulators
- `npm run build` — Run TypeScript typecheck and build production bundle
- `npm run preview` — Preview production build locally
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint
- `npm run format` — Format repository with Prettier
- `npm run test` — Run Vitest unit and component tests (excludes emulator suites; covers schemas, publish, adapters, CSV round-trip, completeness, and QR builder)
- `npm run test:rules` — Run Firestore security rules tests against the Firestore emulator
- `npm run test:integration` — Run end-to-end Auth + Firestore emulator integration tests
- `npm run validate:data` — Validate all datasets in `public/data/` against Zod schemas and cross-references
- `npm run seed:emulator` — Seed `public/data/<id>/` datasets into Firestore drafts and initial live bundles (emulator by default)
- `npm run bootstrap:owner` — Provision the Platform Owner `admins/{uid}` document
- `npm run create:admin` — Provision an admin/member record (supports `--create-auth` on emulators)
- `npm run export:snapshot` — Export live Firestore bundles to `./snapshot-out/<id>/` (or `public/data/<id>/` with `--to-fallback`)

## Project Documentation

- [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) — Current architecture, folder map, data contracts, dependencies, and decisions
- [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) — Supervisor & editor handbook (roles, account setup, drafts vs publish, CSV/Excel hazards, Setup Wizard weights, QR poster printing)
- [docs/SETUP_FIREBASE.md](docs/SETUP_FIREBASE.md) — Step-by-step Firebase Console setup checklist (Spark plan)
- [docs/FIRESTORE_MODEL.md](docs/FIRESTORE_MODEL.md) — Firestore collection layout, chunking, and security design
- [docs/TESTING_P3.md](docs/TESTING_P3.md) — Manual browser verification checks for offline fallback, live publishing, CSV, and QR sheets
- [docs/data/ROUNDTRIP_REPORT.md](docs/data/ROUNDTRIP_REPORT.md) — Demo CSV <-> JSON round-trip verification notes for Prompt 2
