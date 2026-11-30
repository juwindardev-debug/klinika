# Klinika — System Architecture & Tech Stack

> **Status:** DRAFT untuk review.

---

## 1. Prinsip Arsitektur

- **Modular monolith** (bukan microservices) — paling efisien untuk 1 produk, mudah maintain, cocok free tier.
- **Type-safe end-to-end** — TypeScript strict, Zod untuk validasi, Drizzle untuk query.
- **Edge-aware** — desain sadar batas CPU Cloudflare Workers Free (SSR ringan, caching, render statis untuk marketing).
- **Security-by-design** — isolasi tenant di backend + RLS, validasi server-side, audit.
- **Bilingual by default** — tidak ada string hardcoded; semua via i18n.

---

## 2. Tech Stack + Alasan

### Frontend
| Teknologi | Pilihan | Alasan |
|---|---|---|
| Bahasa | **TypeScript (strict)** | Type-safety, mengurangi bug runtime, standar industri |
| Framework | **Next.js 15 (App Router, React 19)** | SSR/RSC untuk performa & SEO; Route Handlers = backend dalam satu repo (hemat deploy) |
| Styling | **Tailwind CSS v4** | Konsistensi via token, cepat, tree-shaken |
| UI kit | **shadcn/ui (Radix)** | Komponen aksesibel, bisa dikustom (bukan template tertutup) |
| State (server) | **TanStack Query** | Cache & sinkronisasi data server yang andal |
| State (UI) | **Zustand** | Ringan, secukupnya (modal, filter) |
| Animasi | **Framer Motion** | Micro-interaction halus, tidak berlebihan |
| Chart | **Tremor / Recharts** | Visualisasi data dashboard berkualitas |
| Validasi | **Zod** | Skema shared client/server |
| i18n | **next-intl** | Bilingual ID/EN, routing locale, pesan terpusat |

### Backend (dalam Next.js)
| Teknologi | Pilihan | Alasan |
|---|---|---|
| Runtime | **Node.js (Cloudflare adapter / OpenNext)** | Kompatibel Next.js; deploy ke Workers |
| API | **Route Handlers + tRPC (opsional)** | REST untuk publik/API key; tRPC untuk app internal (type-safe) |
| Auth | **Auth.js (NextAuth v5)** + **Argon2id** | Kendali penuh, sesi DB, tanpa vendor lock |
| RBAC | Custom policy layer | Permission map per role, guard server-side |
| Background | **Cloudflare Cron Triggers** + tabel `jobs` | Pengingat H-1, retry webhook; idempoten |
| Webhook | Handler + HMAC signature + retry | Integrasi keluar (layanan #2 JDS) |

### Database & Infra
| Teknologi | Pilihan | Alasan |
|---|---|---|
| Database | **PostgreSQL (Neon)** | Relasi kuat, RLS, scale-to-zero, branching untuk dev |
| ORM | **Drizzle ORM** | Ringan, type-safe, cold-start cepat, migrasi jelas |
| Cache/Rate limit | **Upstash Redis** | Serverless, free 250MB, rate limit & cache |
| File storage | **Cloudflare R2** | Free 10GB, tanpa egress fee (logo/foto/ekspor) |
| Cron | **Cloudflare Cron Triggers** | Free 5 cron/akun |

### Supporting
| Kebutuhan | Pilihan |
|---|---|
| Package manager | **pnpm** (via corepack) |
| Unit test | **Vitest** |
| Component test | **Testing Library** |
| E2E test | **Playwright** |
| Lint/format | **ESLint + Prettier** |
| Git hooks | **Husky + lint-staged** |
| CI/CD | **GitHub Actions** |
| Error tracking | **Sentry** (free) |
| Logging | **pino** (structured) |

---

## 3. Arsitektur Tingkat Tinggi

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                      │
│  Next.js App Router (RSC) · React 19 · Tailwind · shadcn     │
└───────────────┬─────────────────────────────────────────────┘
                │ Server Actions / fetch (tRPC/REST)
                ▼
┌─────────────────────────────────────────────────────────────┐
│                 CLOUDFLARE WORKERS (Next.js)                  │
│  ┌───────────────┐  ┌────────────────┐  ┌────────────────┐  │
│  │ Auth (Auth.js)│  │ Route Handlers │  │ RBAC Guard     │  │
│  │ session+Argon2│  │ /api/v1/*      │  │ tenant scoping │  │
│  └───────────────┘  └────────────────┘  └────────────────┘  │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Service layer (domain logic) + Zod validation          │ │
│  └────────────────────────────────────────────────────────┘ │
└───────┬──────────────────────┬──────────────────────┬────────┘
        │ Drizzle              │ ioredis (Upstash)    │ fetch
        ▼                      ▼                      ▼
┌───────────────┐     ┌────────────────┐    ┌──────────────────┐
│ Neon Postgres │     │ Upstash Redis  │    │ External Webhooks│
│ + RLS         │     │ rate limit/cache│   │ (HMAC, retry)    │
└───────────────┘     └────────────────┘    └──────────────────┘
        ▲
        │ Cron Triggers (Cloudflare) → jobs table → reminders/webhook retry
┌───────────────┐
│  R2 storage   │ (opsional: logo/foto/ekspor)
└───────────────┘
```

**Layer:**
1. **Presentation** — RSC + komponen UI; data via Server Actions / route handlers.
2. **API/Edge** — Route Handlers, auth middleware, rate limit (Upstash), CSRF/Origin check.
3. **Domain/Service** — business logic murni (testable), transaksi DB via Drizzle.
4. **Data** — Postgres (RLS), Redis, R2.
5. **Jobs** — cron memicu handler; tabel `jobs` untuk idempotensi & retry.

---

## 4. RBAC — Matriks Permission

Role: `owner`, `admin`, `doctor`, `receptionist`, `patient`, `super_admin` (platform).

| Resource / Aksi | owner | admin | doctor | receptionist | patient | super_admin |
|---|:--:|:--:|:--:|:--:|:--:|:--:|
| Kelola organisasi & billing | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Kelola staf & role | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| CRUD layanan | ✅ | ✅ | ❌ | ⚠️(read) | ❌ | ❌ |
| Set jam praktik | ✅ | ✅ | ⚠️(own) | ❌ | ❌ | ❌ |
| CRUD appointment (semua) | ✅ | ✅ | ⚠️(own) | ✅ | ❌ | ❌ |
| Check-in / ubah status | ✅ | ✅ | ⚠️(own) | ✅ | ❌ | ❌ |
| CRUD pasien | ✅ | ✅ | ⚠️(read) | ✅ | ❌ | ❌ |
| Lihat/ubah catatan kunjungan | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Lihat dashboard analitik | ✅ | ✅ | ⚠️(own) | ⚠️(terbatas) | ❌ | ❌ |
| Lihat audit log | ✅ | ✅ | ❌ | ❌ | ❌ | ⚠️ |
| Kelola API key & webhook | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Booking publik (self) | — | — | — | — | ✅ | — |
| Kelola tenant & paket platform | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

Legend: ✅ penuh · ⚠️ terbatas/own · ❌ tidak.

> Implementasi: setiap route handler & server action memanggil `requirePermission(ctx, action)` yang memeriksa `membership.role` **dan** `tenant_id` resource. Permission map disimpan terpusat di `lib/auth/permissions.ts` (single source of truth), dipakai juga untuk menyembunyikan UI (defense in depth).

---

## 5. Multi-Tenancy Strategy

- **Model:** shared database, shared schema, **discriminator `tenant_id`** di setiap tabel bisnis.
- **Isolation layer 1 (app):** semua query melalui repository yang otomatis menambahkan `WHERE tenant_id = ctx.tenantId`; akses lintas tenant ditolak (uji IDOR).
- **Isolation layer 2 (DB):** **Postgres Row-Level Security (RLS)** dengan `SET app.current_tenant` per transaksi; policy `USING (tenant_id = current_setting('app.current_tenant')::uuid)`.
- **Tenant context:** diambil dari session (membership aktif), bukan dari input klien.

### 5a. RLS scope (implemented M1)

RLS diaktifkan pada **tabel bisnis** (appointments, patients, services, doctor_schedules,
doctor_days_off, medical_notes, subscriptions, invoices, payments, notification_jobs,
notifications, api_keys, webhook_endpoints, webhook_deliveries). Query bisnis dijalankan
via `withTenant(tenantId, tx => …)` yang memanggil `set_config('app.current_tenant', …, true)`
(SET LOCAL) sehingga policy `tenant_id = current_setting('app.current_tenant')::uuid` berlaku.

**Pengecualian (RLS dinonaktifkan sengaja):** `memberships`, `invitations`, `audit_logs`.
Alasannya, tabel ini diakses di luar konteks satu tenant:
- login perlu membaca membership user **sebelum** tenant aktif,
- penerimaan undangan berjalan **sebelum** user menjadi anggota,
- audit platform-level membaca lintas tenant.

Isolasi tabel-tabel ini dijamin oleh **app layer** (semua query di-scope eksplisit by
`user_id`/`tenant_id`) — sudah diverifikasi (RLS test: `memberships` difilter `tenant_id`
di data layer). Di produksi, tabel ini akan dibatasi via **role DB khusus + column-level
grants**; `withTenant` tetap dipakai untuk konsistensi. Detail implementasi:
`src/lib/db/tenant.ts` dan migrasi `drizzle/0002_rls_identity_tables.sql`.

**Prinsip defense-in-depth (WAJIB):** Setiap query data bisnis **harus** memfilter
`tenant_id` secara eksplisit di app layer, meskipun RLS aktif. RLS adalah **lapisan
cadangan**, bukan satu-satunya pengaman — karena RLS **di-bypass untuk owner tabel**
(termasuk saat test berjalan sebagai owner DB, atau bila app keliru memakai role owner).
Temuan ini muncul saat integration test analytics (M4) berjalan sebagai owner dan
menampilkan kebocoran lintas tenant sampai filter eksplisit ditambahkan. Aturan:
`WHERE tenant_id = ctx.tenantId` di semua read model + `withTenant` untuk konteks RLS.

---

## 6. Security Design

| Area | Kontrol |
|---|---|
| Auth | Argon2id hashing, sesi DB, cookie httpOnly+Secure+SameSite=Lax, rotasi sesi |
| Authorization | RBAC server-side + tenant scoping + RLS |
| Input | Validasi Zod di batas API; tolak/​sanitasi input; whitelist field |
| SQL injection | Query parametrik via Drizzle (tidak ada string SQL mentah dari input) |
| XSS | React auto-escape; sanitasi HTML bila ada rich text; CSP header |
| CSRF | SameSite cookie + Origin/Referer check untuk mutasi; token untuk form lintas-situs |
| Rate limiting | Upstash Redis: per-IP (publik booking/login) + per-API-key |
| Headers | CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy |
| Secrets | Env terenkripsi (Cloudflare secrets); tidak ada di repo |
| API security | API key di-hash, scope terbatas, rate limit, audit pemakaian |
| Webhook | HMAC-SHA256 signature + timestamp anti-replay |
| File upload | Validasi MIME & ukuran, simpan di R2, nama acak, tanpa eksekusi |
| Dependency | `pnpm audit` + Dependabot di CI |
| Data isolation | RLS + guard; audit akses catatan pasien |

---

## 7. Non-Functional Mapping

| NFR | Cara memenuhi |
|---|---|
| Performance | Query ter-index, cache dashboard (Upstash), RSC streaming, render statis marketing |
| Scalability | Stateless Workers, connection pooling Neon, modular domain |
| Reliability | Error boundaries, retry job, idempoten cron |
| Observability | pino logs + Sentry + audit log |
| Maintainability | TS strict, lint, struktur folder modular |

---

## 8. Struktur Repo (rencana)

```
portofolio-001/
├─ docs/                     # spesifikasi (file ini & lainnya)
├─ src/
│  ├─ app/
│  │  ├─ (marketing)/        # landing
│  │  ├─ (public)/book/[slug]/
│  │  ├─ (auth)/login|register|reset|verify/
│  │  ├─ (app)/app/...       # tenant app
│  │  ├─ (admin)/admin/...   # platform admin
│  │  └─ api/v1/...          # REST API
│  ├─ components/ui/         # shadcn components
│  ├─ components/...         # domain components
│  ├─ lib/
│  │  ├─ auth/               # auth, permissions, session
│  │  ├─ db/                 # drizzle client, schema, repositories
│  │  ├─ services/           # domain logic (appointments, billing...)
│  │  ├─ jobs/               # cron handlers
│  │  ├─ validators/         # zod schemas
│  │  └─ utils/
│  ├─ i18n/                  # messages ID/EN
│  └─ styles/
├─ drizzle/                  # migrations
├─ tests/                    # unit, integration, e2e
├─ .github/workflows/        # CI
├─ wrangler.toml             # Cloudflare config
├─ package.json
└─ README.md
```

---

## 9. Keputusan Arsitektur (ADR ringkas)

- **ADR-001** Modular monolith > microservices — efisiensi & maintainability untuk produk tunggal.
- **ADR-002** Next.js full-stack > frontend/backend terpisah — satu deploy, type-safe, hemat free tier.
- **ADR-003** Postgres+RLS > schema-per-tenant — biaya & operasional lebih rendah, isolasi kuat.
- **ADR-004** Drizzle > Prisma — cold-start & kontrol SQL lebih baik di edge.
- **ADR-005** Billing provider mock — menghormati batasan "tanpa API berbayar"; mudah ditukar nanti.
- **ADR-006** Cloudflare > Vercel Hobby — kepatuhan penggunaan komersial.
