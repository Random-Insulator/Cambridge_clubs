# CambridgeClubs — Multi-Tenant School Co-Curricular Platform

A full-stack co-curricular clubs discovery, attendance, holistic portfolio (NEP 2020 / PARAKH / SEWA), and school inspection platform built with Node.js, Express, PostgreSQL (`@neondatabase/serverless` / embedded PGlite), and zero-build ES Modules.

## Key Features
- **Public Discovery (`start.html`, `explore.html`, `club.html`):** Editorial Paper & Ink directory, Mood Picker, 3D Featured Club Pass, AI Club Buddy, and live Inter-House Cup ticker.
- **Student Hub (`student.html`):** Unified multi-club auto-detect login, `#studentClubSwitcher`, tasks, polls, attendance check-in, peer/mentor chat, 360° reflections, badges, and printable Digital Portfolio + 9:16 shareable status cards.
- **Mentor Workspace (`backend/portal/dashboard.html`):** Roll-call attendance with correction guardrails, activity uploads, roster & leadership management, HPC remark drafting, and SEWA tracking.
- **Principal's Command Centre (`backend/portal/admin.html`):** Approval queues, safeguarding moderation, facility booking review, bulk CSV student import & printable credential slips, white-label school branding, multi-tenant school provisioning (`POST /api/admin/schools`), and SARAS/CBSE Inspection Dossier export.

## Local Development
```bash
npm install
node backend/server.js
```
The server runs on `http://localhost:3001` using embedded PGlite PostgreSQL (or `DATABASE_URL` / `POSTGRES_URL` when configured).

## Verification
```bash
npm run test:smoke
```
Runs the Playwright smoke and end-to-end test suites (`tests/smoke.spec.js` and `tests/e2e.spec.js`).

See [ARCHITECTURE_SPEC.md](ARCHITECTURE_SPEC.md) for API routes, auth invariants, and design tokens.
