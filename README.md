# CampusGuide

Multilingual campus information web application for students, parents, visitors, and applicants. Supports multiple isolated campus datasets, static bundled JSON fallback, role-scoped admin routes, and self-hosted multilingual typography (`en`, `kn`, `hi`, `ta`, `te`).

## Quick Start

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Validate bundled campus datasets:
   ```bash
   npm run validate:data
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Run TypeScript typecheck and build production bundle
- `npm run preview` — Preview production build locally
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint
- `npm run format` — Format repository with Prettier
- `npm run test` — Run Vitest unit and integration tests
- `npm run validate:data` — Validate all datasets in `public/data/` against Zod schemas and cross-references

## Project Documentation

See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for architecture, data contracts, tech stack versions, and recorded decisions.
