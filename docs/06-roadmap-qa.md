# Klinika — Implementation Roadmap & QA Plan

> **Status:** DRAFT untuk review. Estimasi dalam hari-kerja fokus (indikatif).

---

## 1. Milestone (modular, bertahap)

| Fase | Fokus | Deliverable | Definition of Done | Est. |
|---|---|---|---|---|
| **M0** | Fondasi | Repo, CI (lint/typecheck/test), struktur folder, design tokens, skema DB + migrasi awal, seed data | `pnpm build` hijau di CI; migrasi jalan; seed jalan | 2–3 |
| **M1** | Auth & Tenancy | Register/login/logout, Auth.js, Argon2, onboarding org, undang staf, RBAC guard, RLS aktif | Register→org→undang staf berfungsi; uji IDOR lulus | 3–4 |
| **M2** | Operasional Inti | Services CRUD, doctor schedules, patients CRUD, appointments (kalender, anti-bentrok, status lifecycle) | Booking tanpa bentrok; status berubah benar; E2E inti lulus | 5–7 |
| **M3** | Billing | Plans, subscription, invoice mock, simulasi bayar + webhook, quota enforcement | Upgrade/downgrade mengubah kuota; invoice ter-generate | 4–5 |
| **M4** | Dashboard & Audit | KPI + grafik dari data nyata, audit log + filter | KPI = query DB; audit mencatat aksi sensitif | 3–4 |
| **M5** | Publik & Reminder | Booking publik `/book/[slug]`, cron reminder H-1, notifikasi in-app + log | Booking publik membuat appointment; cron idempoten | 3–4 |
| **M6** | API & Webhook | REST `/api/v1` + API key + webhook HMAC + retry + docs | API key scoped berfungsi; webhook terkirim & retry | 3 |
| **M7** | Hardening & QA | Security pass, a11y, responsive, unit/integration/E2E, performance | Semua test hijau; audit keamanan checklist lulus | 4–5 |
| **M8** | Deploy & Showcase | Deploy Cloudflare+Neon+Upstash, smoke test, README, demo account, screenshot, case study | URL publik hidup; dokumentasi lengkap | 3–4 |

**Total indikatif: ~30–39 hari kerja fokus** (dikerjakan bertahap; tiap fase = PR terpisah untuk review).

---

## 2. Rencana QA (berlapis)

### 2.1 Unit Testing (Vitest)
- Business logic: overlap detection appointment, quota enforcement, status transitions, perhitungan KPI, idempotensi reminder, HMAC webhook, RBAC permission map.
- Validator Zod (skema input).
- Utility tanggal/uang/i18n.

### 2.2 Integration Testing
- Route handler + DB (test database / Neon branch): auth flow, appointment CRUD, billing webhook, API key auth.
- **Tenant isolation** (uji IDOR: akses resource tenant lain → 403/404).
- RLS: query tanpa konteks tenant → kosong.

### 2.3 E2E Testing (Playwright)
- Flow: register→onboarding→booking→check-in→selesai.
- Flow: booking publik → tampil di antrean staf.
- Flow: upgrade paket (mock) → kuota naik.
- Flow: switch bahasa ID/EN.
- Flow: API key → panggil endpoint.

### 2.4 Security Testing
- IDOR/tenant isolation (semua resource).
- XSS (input teks bebas), CSRF (mutasi tanpa origin valid ditolak).
- Authz matrix (role×action) sesuai tabel RBAC.
- Rate limit (login & booking publik).
- Header keamanan (CSP, HSTS, dll).
- `pnpm audit` + review dependency.

### 2.5 Responsive & Accessibility
- Uji 3 breakpoint (desktop/tablet/mobile) untuk halaman kunci.
- axe-core otomatis + uji keyboard & screen reader dasar; verifikasi kontras.

### 2.6 Performance
- Lighthouse (marketing ≥90, app ≥80).
- Ukur p95 query (log timing) untuk endpoint utama.
- Uji beban ringan (k6/artillery opsional) pada booking publik.

### 2.7 Regression
- Suite test dijalankan di CI setiap PR; wajib hijau sebelum merge.

---

## 3. CI/CD (GitHub Actions)

Pipeline per PR:
1. `pnpm install --frozen-lockfile`
2. `pnpm lint`
3. `pnpm typecheck`
4. `pnpm test` (unit + integration dengan DB ephemeral)
5. `pnpm build`
6. (opsional) `pnpm test:e2e` di job terpisah
7. Deploy preview (Cloudflare) untuk branch tertentu.

---

## 4. Definition of Done (per proyek)

- Semua fitur MVP **berfungsi dengan data nyata** (bukan dekorasi).
- Semua tombol/navigasi bekerja; error handling konsisten.
- Isolasi tenant teruji; RBAC sesuai matriks.
- Responsif desktop/tablet/mobile; aksesibilitas AA alur inti.
- Test (unit/integration/E2E) hijau; security checklist lulus.
- Deploy publik hidup + smoke test lulus.
- Dokumentasi: README, setup guide, demo account, screenshot, case study.
- Tidak ada secret di repo; dependency aman.

---

## 5. Urutan Eksekusi yang Disarankan (setelah persetujuan)

1. Setujui dokumen ini + `02-architecture.md` + `03-database-design.md`.
2. **M0** — scaffold repo & CI (PR #1).
3. **M1** — auth & tenancy (PR #2).
4. ... lanjut per milestone; review tiap PR.
5. **M8** — deploy & showcase.

---

## 6. Catatan

- Estimasi bersifat indikatif dan akan dikalibrasi setelah M0–M1.
- Tidak ada perubahan besar pada file yang sudah ada tanpa persetujuan.
- Setiap milestone menghasilkan commit & dokumentasi yang bisa dilacak.
