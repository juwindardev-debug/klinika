# Klinika — QA & Security Report (M7)

> Scope: hardening pass, security controls, automated testing, accessibility, and
> dependency hygiene. Companion to `docs/02-architecture.md` (§6 Security).

---

## 1. Automated test suite (all green)

| Layer | Tool | Count | What it covers |
|---|---|---|---|
| Unit | Vitest | 55 | RBAC permissions, Argon2id, slug, slot generation, appointment state machine, validators, quota, webhook HMAC + AES-GCM, API-key, rate-limit |
| Integration | Vitest + real Postgres | 43 | RLS tenant isolation, appointment anti-overlap/state machine, billing (subscribe→pay→webhook), analytics aggregation, audit, public booking, reminders (idempotent), API-key auth, webhook dispatch (success + retry) |
| E2E | Playwright | 16 | Auth & route protection, public booking end-to-end, billing page, REST API auth (401), **security headers/CSP nonce**, access control redirects, 404 |
| Accessibility | axe-core (Playwright) | 4 pages | WCAG 2.1 AA (no serious/critical violations) on login, public booking, dashboard, appointments |

Run:
```bash
pnpm test                       # unit + integration (set RUN_DB_TESTS=1 + DATABASE_URL for DB tests)
pnpm test:e2e                   # Playwright (needs `pnpm build` + seeded DB)
```

---

## 2. Security controls implemented

| Area | Control |
|---|---|
| **Authentication** | Auth.js v5 (JWT sessions), **Argon2id** password hashing (OWASP params, `hash-wasm`). httpOnly, SameSite cookies; secure in prod. |
| **Authorization** | Central RBAC (`src/lib/auth/permissions.ts`); server-side `requirePermission()` on every action/route; UI hides unauthorized actions (defense-in-depth). |
| **Tenant isolation** | App-layer `WHERE tenant_id = …` on **every** query **+** Postgres **RLS** as a backstop (`withTenant` sets `app.current_tenant`). Verified by integration tests. |
| **Input validation** | **Zod** schemas at every boundary (server actions, API, public booking). API returns 422 with issues. |
| **CSRF** | Next.js Server Actions (origin-bound) + SameSite=Lax cookies; API uses bearer keys (no cookie auth). |
| **XSS** | React auto-escaping; **nonce-based CSP** (`script-src 'self' 'nonce-…' 'strict-dynamic'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`); no `dangerouslySetInnerHTML` from user data. |
| **SQL injection** | Drizzle **parameterized** queries; no string-concatenated SQL from user input. |
| **Security headers** | CSP (per-request nonce), HSTS (prod), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`. Applied in `src/middleware.ts`. |
| **Rate limiting** | Fixed-window limiter on public booking slots/book, `/api/v1` (per key), login (fail audit). |
| **Secrets** | Never in repo (`.env` git-ignored). Webhook signing secrets stored **AES-256-GCM encrypted**; API keys stored as hash only. |
| **Webhooks (in/out)** | HMAC-SHA256 signatures with timestamp **anti-replay**; constant-time compare; outgoing retry with exponential backoff + delivery log. |
| **Audit** | Append-only `audit_logs` for sensitive actions (login fail, patient/appointment changes, billing, API key/webhook changes). |
| **Dependencies** | `pnpm audit --prod` → **0 known vulnerabilities** (see §4). CI runs audit gate at `--audit-level=high`. |
| **Error handling** | No stack traces leaked to clients; generic API errors; server logs structured. |

### OWASP Top 10 (2021) mapping
- **A01 Broken Access Control** → RBAC + tenant scoping + RLS + IDOR integration tests.
- **A02 Cryptographic Failures** → Argon2id, AES-GCM secret encryption, HSTS, secure cookies.
- **A03 Injection** → Drizzle parameterization + Zod validation.
- **A04 Insecure Design** → threat-aware design (quota, audit, least privilege).
- **A05 Security Misconfiguration** → hardened headers + CSP, no powered-by, disabled RLS exceptions documented.
- **A06 Vulnerable Components** → patched deps, audit gate, Dependabot-ready.
- **A07 Auth Failures** → strong hashing, rate-limited login, audit of failures.
- **A08 Data Integrity** → signed webhooks, idempotency keys.
- **A09 Logging/Monitoring** → audit log; Sentry integration point (see §5).
- **A10 SSRF** → outgoing webhook URLs are tenant-configured and delivered from the server; recommended production allowlist (see §5).

---

## 3. Findings & fixes (this milestone)

1. **Dependency CVEs (high):** `drizzle-orm` SQL-identifier injection, `postcss` path-traversal/XSS, `zod` memory exhaustion → upgraded to `drizzle-orm@0.45.4`, `postcss@8.5.34` (pnpm override), `zod@4.6.7`. Result: **0 known vulnerabilities**.
2. **Accessibility (serious):** brand/warning semantic badge text failed 4.5:1 contrast (4.23–4.46:1) → darkened `--color-brand`, `--color-warning`, `--color-success`, `--color-info`, `--color-danger`, `--color-muted` for AA. axe now reports **no serious/critical** violations on audited pages.
3. **Defense-in-depth (carried from M4):** all analytics/read queries now filter `tenant_id` explicitly (RLS alone is bypassed for table owners).
4. **Middleware modernization:** security headers + CSP moved into `middleware.ts` so they can carry a **per-request nonce** (verified: fresh nonce each request; Next tags its scripts).

---

## 4. Dependency audit (snapshot)

```
pnpm audit --prod  →  No known vulnerabilities found
```
Pinned/mitigated: drizzle-orm 0.45.4, postcss ≥8.5.34 (override), zod 4.6.7, next 15.5.29 (patched).

---

## 5. Known limitations & production hardening backlog

| Item | Current (portfolio/demo) | Production recommendation |
|---|---|---|
| Rate limiter | In-memory per instance | Upstash Redis (shared, distributed) |
| Error monitoring | Sentry integration point | Enable Sentry DSN + alerts |
| Webhook SSRF | URL configurable by tenant | Egress allowlist / block private IPs / DNS-rebinding guard |
| RLS enforcement | App connects as owner (RLS bypassed in dev) | Connect as **non-owner role**; `FORCE ROW LEVEL SECURITY`; column grants on identity tables |
| Session revocation | JWT (7-day) | Add `tokenVersion` for instant revoke |
| MFA | Not implemented | TOTP/WebAuthn for owner/admin |
| CSP reporting | Report-only not wired | Add `report-to`/`report-uri` collection |

---

## 6. Performance notes

- Halaman marketing & auth = statis/ringan; app shell shared JS ~103 kB (chart pages heavier by design).
- Dashboard/charts adalah client components (Recharts) — di-render setelah data server (RSC) siap; query ter-index.
- Rekomendasi lanjutan: ISR untuk halaman publik, `next/image` untuk aset, query timing dashboard di bawah beban nyata (validasi saat deploy M8).
