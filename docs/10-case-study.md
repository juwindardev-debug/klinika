# Case Study — Klinika: Multi-Tenant Clinic Operations SaaS

> **Portfolio Project #1 · Juwantara Digital Studio (JDS)**
> **Live demo:** https://klinika-ibrl.netlify.app
> **Kode sumber:** https://github.com/juwindardev-debug/klinika

---

## 1. Ringkasan

**Klinika** adalah platform **SaaS multi-tenant** untuk klinik kecil (dokter umum, gigi, fisioterapi, kecantikan medis) guna mengelola **jadwal pasien, catatan kunjungan, staf, layanan, langganan, dan tagihan** dalam satu sistem yang aman dan bilingual (ID/EN). Klinika menggantikan pengelolaan manual (buku/WhatsApp/Excel) dengan alur kerja digital yang mencegah jadwal bentrok, menekan pasien tidak hadir (*no-show*) lewat pengingat otomatis, dan menyajikan data operasional akurat.

Proyek ini dibangun sebagai **etalase kemampuan engineering JDS**: bukan sekadar tampilan, melainkan sistem dengan **isolasi data multi-tenant, RBAC, billing, API publik, webhook, dan audit** — semuanya berfungsi dengan data nyata.

---

## 2. Masalah (Business Problem)

Klinik kecil umumnya mengelola operasional secara manual → **jadwal bentrok**, **no-show tinggi** (kursi praktik kosong = pendapatan hilang), **data pasien tercecer**, dan **tanpa visibilitas bisnis**. Solusi EMR enterprise terlalu mahal/kompleks. Ada celah pasar untuk SaaS sederhana, aman, dan terjangkau.

---

## 3. Solusi (What was built)

| Area | Fitur yang berfungsi |
|---|---|
| **Autentikasi & Tenant** | Registrasi organisasi + trial, login aman (Argon2id), undang staf, isolasi data per-tenant |
| **Operasional** | CRUD layanan, jam praktik dokter + hari libur, pasien + riwayat kunjungan, **penjadwalan appointment** dengan slot live, **anti-double-booking**, state machine status, reschedule, catatan kunjungan |
| **Booking Publik** | Halaman `/book/[slug]` per-klinik: pilih layanan → dokter → slot → konfirmasi (rate-limited, honeypot) |
| **Billing** | Paket Free/Pro/Clinic, invoice **mock**, pembayaran + **webhook** (HMAC), **quota enforcement** (staf & appointment) |
| **Analitik** | Dashboard KPI + grafik (trend appointment, distribusi status, revenue, dokter tersibuk) — **dari data nyata** |
| **Notifikasi & Reminder** | Pengingat H-1 otomatis (cron, **idempoten**), notifikasi in-app + badge |
| **REST API & Webhook** | `/api/v1/*` dengan **API key + scope**, webhook keluar bertanda tangan + retry, **OpenAPI 3.1** |
| **Audit & Developer** | Audit log (filter aktor/aksi/tanggal), konsol developer (kelola API key & webhook) |
| **Bilingual** | UI Indonesia + English (fondasi i18n) |

---

## 4. Tech Stack (dan alasannya)

- **Next.js 15 (App Router, React 19) + TypeScript** — SSR/RSC untuk performa & SEO; Route Handlers = backend dalam satu repo (hemat biaya & tipe end-to-end).
- **Tailwind CSS v4 + design tokens (OKLCH)** — design system konsisten, aksesibel, ringan.
- **PostgreSQL (Neon) + Drizzle ORM** — relasi kuat + **Row-Level Security**; Drizzle ringan & type-safe.
- **Auth.js v5 + Argon2id (`hash-wasm`)** — auth dengan hashing kuat yang jalan di Node & edge.
- **Recharts** — visualisasi dashboard.
- **Zod** — validasi di semua batas (server actions, API).
- **Vitest + Playwright + axe-core** — unit/integration/E2E + audit aksesibilitas.
- **Netlify + Neon** — hosting gratis (Next.js runtime) + Postgres gratis.

---

## 5. Arsitektur & Engineering Highlights

- **Multi-tenant isolation 2 lapis:** setiap query difilter `tenant_id` eksplisit **dan** Postgres **RLS** sebagai cadangan (diverifikasi lewat integration test: role non-owner hanya melihat baris tenant-nya; tanpa konteks = 0 baris).
- **Anti-double-booking di level DB:** constraint `EXCLUDE USING gist` pada `appointments` (cancelled/no-show membebaskan slot) → aman dari race condition.
- **State machine appointment** murni & teruji (booked→confirmed→arrived→in_progress→completed; cancelled/no_show terminal).
- **Billing provider mock** dengan **webhook HMAC** + **idempotensi**; mudah ditukar ke Stripe/Midtrans.
- **Outgoing webhook** bertanda tangan (gaya Stripe `t=,v1=`), **retry exponential backoff**, log pengiriman; signing secret disimpan **terenkripsi AES-256-GCM**.
- **API key** disimpan sebagai hash + scope + rate limit per key.
- **Cron reminder** idempoten (status flip atomik dalam transaksi).
- **Security-by-design:** CSP **nonce per-request**, HSTS, RBAC server-side, validasi Zod, rate limiting, audit log, **0 known dependency vulnerabilities**.
- **Kualitas:** **98 unit+integration test** & **16 E2E (Playwright) + 4 audit aksesibilitas** — semua hijau; CI GitHub Actions (lint→typecheck→test→build→audit→e2e).

---

## 6. Keamanan (ringkas)

OWASP Top-10 dipetakan (lihat `docs/08-qa-and-security.md`): kontrol akses (RBAC+tenant+RLS), kriptografi (Argon2id, AES-GCM, HSTS), injeksi (Drizzle parameterized + Zod), header & CSP, rate limiting, webhook signature anti-replay, audit. `pnpm audit --prod` → **0 known vulnerabilities**.

---

## 7. Hasil (Result)

- **Live & fully functional** di https://klinika-ibrl.netlify.app (login, dashboard, booking publik, API, webhook, billing — teruji end-to-end).
- **Skala kode:** ~180 file, 8 milestone (M0–M8), TypeScript strict, dokumentasi lengkap (PRD, arsitektur, DB, design system, deployment, QA, case study).
- **Dampak bisnis yang dituju:** menekan no-show ≥30% (via reminder), setup klinik < 10 menit, dan visibilitas operasional real-time.

---

## 8. Akun Demo

| Peran | Email | Password |
|---|---|---|
| Owner | `owner@sehatbersama.test` | `Password123!` |
| Owner (klinik lain) | `owner@dentalcare.test` / `owner@physiocare.test` | `Password123!` |

Booking publik contoh: `https://klinika-ibrl.netlify.app/book/dentalcare-plus`

---

## 9. Screenshot

Lihat folder [`docs/screenshots/`](./screenshots): landing, booking publik, login, dashboard, appointment, pasien, layanan, billing, developer, audit.

---

## 10. Yang Ditunjukkan ke Calon Klien

Klinika membuktikan JDS mampu membangun **produk SaaS kelas produksi**, bukan sekadar website: multi-tenancy, otorisasi granular, billing, integrasi API/webhook, keamanan, pengujian otomatis, dan deployment nyata — pola yang sama dapat diterapkan ke beragam industri klien (ERP, CRM, marketplace, sistem informasi, dsb.).
