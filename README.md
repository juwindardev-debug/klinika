# Klinika — Clinic Operations & Patient Scheduling Platform

> Multi-tenant SaaS for small clinics to manage appointments, patients, staff, and
> billing — securely and affordably.
>
> **Portfolio Project #1 — Juwantara Digital Studio (JDS).**

**Status:** ✅ **LIVE** — Milestones **M0–M8** complete (Scaffold → Auth → Operations → Billing → Analytics/Audit → Public Booking/Reminders → REST API/Webhooks → Hardening/QA → **Deployed**).

- 🌐 **Live demo:** **https://klinika-ibrl.netlify.app**
- 📸 **Screenshots:** [`docs/screenshots/`](./docs/screenshots)
- 📄 **Case study:** [`docs/10-case-study.md`](./docs/10-case-study.md)
- 🔌 **Public REST API:** [`public/openapi.yaml`](./public/openapi.yaml)

### Demo login
| Role | Email | Password |
|---|---|---|
| Owner | `owner@sehatbersama.test` | `Password123!` |
| Owner (other clinics) | `owner@dentalcare.test` · `owner@physiocare.test` | `Password123!` |

Public booking example: https://klinika-ibrl.netlify.app/book/dentalcare-plus

![Dashboard](docs/screenshots/04-dashboard.png)

## Deploy (free)
Step-by-step beginner guide: **[`docs/09-deploy-guide.md`](./docs/09-deploy-guide.md)**.
Stack: **Netlify** (hosts Next.js, SSR + API + middleware) + **Neon** (PostgreSQL), both free.

> **Performance note:** the Neon database is hosted in **US East (Ohio)** to colocate with
> Netlify's default function region (`cmh`). Keeping compute and database in the same
> region removes cross-continent round-trips (which otherwise add several seconds per
> page on DB-heavy screens).
Config already included: `netlify.toml` + `@netlify/plugin-nextjs`. Set env vars (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `WEBHOOK_*`, `CRON_SECRET`), then run `pnpm db:migrate && pnpm db:seed` against the Neon database.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, React 19) · TypeScript (strict) |
| Styling | Tailwind CSS v4 · design tokens (OKLCH) |
| Database | PostgreSQL · Drizzle ORM |
| Security | Multi-tenant isolation (app scoping + **Postgres RLS**), anti-overlap EXCLUDE constraint |
| Testing | Vitest (+ Testing Library), Playwright (E2E, later) |
| CI/CD | GitHub Actions |
| Deploy target | Cloudflare Workers/Pages + Neon + Upstash (free tier) |

See `docs/02-architecture.md` for rationale and `docs/05-deployment-free-tier.md` for hosting.

---

## Getting started

### Prerequisites
- Node.js ≥ 20 (tested on 22)
- pnpm (`npm i -g pnpm`)
- PostgreSQL (local) **or** Docker

### 1. Install
```bash
pnpm install
```

### 2. Configure environment
```bash
cp .env.example .env   # then edit DATABASE_URL etc.
```
Local DB via Docker:
```bash
docker run -d --name klinika-pg \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_USER=postgres -e POSTGRES_DB=klinika \
  -p 5433:5432 postgres:16-alpine
# DATABASE_URL="postgresql://postgres:postgres@localhost:5433/klinika"
```

### 3. Database
```bash
pnpm db:migrate    # apply schema + RLS + constraints
pnpm db:seed       # realistic, fictional demo data
```

### 4. Develop
```bash
pnpm dev           # http://localhost:3000
```

---

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start dev server |
| `pnpm build` | Production build |
| `pnpm start` | Run production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | TypeScript `tsc --noEmit` |
| `pnpm test` | Vitest unit tests |
| `pnpm db:generate` | Generate Drizzle migration from schema |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:seed` | Seed demo data |
| `pnpm db:reset` | Truncate all data |
| `pnpm db:studio` | Drizzle Studio |

---

## Demo data

Seed creates **3 fictional clinics**, 10 users, 72 patients, ~305 appointments
(past/today/future), invoices, reminders, audit logs, and API/webhook records.

- **Login (all users):** password `Password123!`
- **Example owner:** `owner@sehatbersama.test`
- Other owners: `owner@dentalcare.test`, `owner@physiocare.test`

> All data is fictional. No real personal data.

---

## Project structure

```
docs/                      # product & technical specs
src/
  app/                     # Next.js routes (App Router)
  lib/
    db/                    # Drizzle schema + client
    utils.ts               # cn() and helpers
  app/globals.css          # design tokens
drizzle/                   # migrations (0000 schema, 0001 RLS+constraints)
scripts/                   # seed.ts, reset.ts
tests/                     # unit / integration / e2e
.github/workflows/ci.yml   # CI pipeline
```

---

## Security highlights (already in M0)

- **Authentication:** Auth.js v5 (JWT sessions) + **Argon2id** password hashing (works on Node & edge).
- **RBAC:** central permission map (`src/lib/auth/permissions.ts`), enforced server-side.
- **Tenant isolation at DB level:** Row-Level Security on business tables; every query
  runs through `withTenant()` which sets `app.current_tenant`. Verified a non-owner role
  sees only its tenant's rows (0 without context). Identity tables (`memberships`,
  `invitations`, `audit_logs`) are app-scoped (see `docs/02-architecture.md` §5a).
- **No double-booking:** Postgres `EXCLUDE USING gist` constraint on `appointments`
  (cancelled/no-show release the slot).
- Security headers configured in `next.config.ts` (CSP hardened further in M7).

### Demo login
- Owner: `owner@sehatbersama.test` / `Password123!`
- (All seeded users share the demo password.)

See `docs/02-architecture.md` §6 and `docs/03-database-design.md`.

---

## Documentation

Full product & technical specification lives in [`docs/`](./docs):
`00-product-brief` → `01-prd` → `02-architecture` → `03-database-design` →
`04-design-system` → `05-deployment-free-tier` → `06-roadmap-qa`.

---

© Juwantara Digital Studio — Professional Web Development & Digital Solutions.
