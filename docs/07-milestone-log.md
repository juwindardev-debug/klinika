# Milestone Log

## M0 — Scaffold & Foundation ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Toolchain:** pnpm (via npm global), Node 22, TypeScript strict, ESLint 9 (flat), Prettier.
- **Next.js 15.5.29** (App Router, React 19) — dipilih versi **patched** karena 15.1.6 memiliki CVE.
- **Tailwind CSS v4** + design tokens OKLCH di `src/app/globals.css` (brand teal-ink + accent coral, light/dark, fokus aksesibel, reduced-motion).
- **Typography:** Inter (body), Bricolage Grotesque (display), JetBrains Mono (mono) via next/font.
- **Landing placeholder** + `cn()` util + metadata + security headers di `next.config.ts`.
- **Database (Drizzle):** 22 tabel lengkap (tenancy, auth, ops, billing, notifikasi, audit, API keys, webhook).
- **Migrasi:**
  - `0000_redundant_angel.sql` — schema generated.
  - `0001_rls_and_constraints.sql` — `btree_gist`, **anti-overlap EXCLUDE constraint** (cancelled/no-show dikecualikan), **RLS** pada 17 tabel.
- **Seed** (`scripts/seed.ts`): 3 klinik fiktif, 10 user, 72 pasien, ~305 appointment, invoice, reminder jobs, audit, API key & webhook. Deterministik.
- **Reset** (`scripts/reset.ts`).
- **Testing:** Vitest + Testing Library + jsdom; contoh unit test.
- **CI:** GitHub Actions (install → lint → typecheck → test → build).

### Verifikasi (lulus)
- `pnpm typecheck` → 0 error.
- `pnpm lint` → 0 error.
- `pnpm test` → 3/3 passed.
- `pnpm build` → sukses (4 static routes).
- Migrasi + seed jalan di Postgres 16 (Docker).
- **RLS teruji:** owner lihat 305 appointment, role app (non-owner) dengan konteks tenant hanya 77, tanpa konteks 0.
- **Anti double-booking teruji:** insert overlap ditolak (`exclusion_violation`).

### Catatan / keputusan
- Next.js dinaikkan ke 15.5.29 (security patch).
- Email disimpan sebagai `text` (case-insensitive ditangani aplikasi) untuk menghindari dependency ekstensi `citext` pada migrasi Drizzle; dapat dipertimbangkan `citext` di fase hardening.
- Driver DB saat ini `postgres` (Node) untuk dev/scripts; akan ditukar ke `@neondatabase/serverless` saat deploy (M8) tanpa mengubah call-site.
- RLS akan benar-benar menegakkan isolasi saat app memakai role **non-owner**; strategi role produksi didokumentasikan di `docs/02-architecture.md`.

### Berikutnya
- **M1 — Auth & Tenancy:** Auth.js, Argon2id, register/login/logout, onboarding organisasi, undang staf, RBAC guard, tenant context untuk RLS.

---

## M1 — Auth & Tenancy ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Auth.js v5 (NextAuth beta)** dengan Credentials provider, **sesi JWT** (membawa `id`, `role`, `tenantId`, `tenantSlug`).
  - `src/lib/auth/config.ts` — konfigurasi **edge-safe** (dipakai middleware, tanpa DB).
  - `src/lib/auth/index.ts` — instance penuh (Node) + verifikasi ke DB.
  - `src/lib/auth/session.ts` — `requireStaffSession()` / `requirePermission()`.
- **Argon2id** via `hash-wasm` (works di Node & edge) — `src/lib/auth/password.ts`. Parameter OWASP (m=19MiB, t=2, p=1).
- **Token & hashing** — `src/lib/auth/tokens.ts` (opaque token + SHA-256 untuk undangan).
- **RBAC** — `src/lib/auth/permissions.ts` (single source of truth; 5 role, permission map sesuai matriks).
- **Multi-tenant enforcement:**
  - `src/lib/db/tenant.ts` → `withTenant()` menjalankan `set_config('app.current_tenant', …, true)` (SET LOCAL) per transaksi → mengaktifkan RLS.
  - **Migrasi `0002`**: RLS dinonaktifkan khusus untuk `memberships`, `invitations`, `audit_logs` (diakses di luar konteks tenant saat login/accept/platform). Tabel bisnis lain tetap RLS-aktif + query di-scope eksplisit.
- **Domain service** — `src/lib/services/auth-service.ts`: `registerOrganization` (buat tenant + owner + trial 14 hari + audit, atomic), `inviteStaff`, `acceptInvitation`.
- **Server actions** — `src/lib/actions/auth.ts` (login/register/logout/accept), `src/lib/actions/staff.ts` (invite dengan batas peran).
- **UI:** `/login`, `/register`, `/accept-invite` (AuthCard, form React 19 `useActionState`, `useFormStatus`), app shell responsif (sidebar + drawer mobile, topbar, logout), `/app` dashboard (KPI **dari data nyata** via `withTenant`), `/app/staff` (tabel anggota + form undang + tautan undangan).
- **Middleware** (`src/middleware.ts`) — proteksi `/app/*` (redirect anon → `/login`), redirect user login dari halaman auth, blokir non-staff.

### Verifikasi (lulus)
- `pnpm typecheck` → 0 error · `pnpm lint` → 0 error · `pnpm build` → sukses (9 route) · build **tanpa DB** (CI-safe).
- `pnpm test` → **22/22** (unit: permissions 8, password 5, slug 4, utils 3; integration: **RLS isolation 2**).
- **E2E auth live** (server `next start` + DB):
  - CSRF issued · login 200 · session `owner@sehatbersama.test / role=owner / tenant=sehat-bersama`.
  - `/app` (auth) → 200 + konten dashboard; `/app` (anon) → **307** redirect.
  - Password salah → **tanpa sesi**; `/register` reachable.
- **RLS integration test** (role non-owner): scoped → hanya baris tenant-nya (< global), tanpa konteks → **0**.

### Catatan / keputusan
- **RLS identity-table exception** didokumentasikan (lihat `docs/02-architecture.md` §5a). Isolasi tabel tsb dijamin di app layer; produksi akan memakai role DB + column-level grants.
- Sesi **JWT** (bukan DB) agar middleware edge-safe & cepat; trade-off: revokasi instan butuh `tokenVersion` (direncanakan di hardening M7).
- Saat deploy (M8) ke Cloudflare: tambahkan flag `nodejs_compat` (OpenNext) karena Auth.js edge bundle mereferensikan `CompressionStream` (tersedia di Workers). Warning build terkait bersifat non-fatal.
- Multi-tenant per-user >1 masih memilih membership aktif pertama; tenant switcher menyusul.

### Berikutnya
- **M2 — Operasional Inti:** CRUD layanan, jam praktik dokter, CRUD pasien, **penjadwalan appointment** (kalender, anti-bentrok, status lifecycle).

---

## M2 — Operasional Inti ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Domain murni (testable, tanpa DB):**
  - `src/lib/domain/appointment-status.ts` — state machine status (booked→confirmed→arrived→in_progress→completed; cancelled/no_show; terminal tanpa transisi keluar).
  - `src/lib/domain/slots.ts` — `generateSlots()` + `overlaps()` (window-based, durasi layanan, penanda ketersediaan).
- **Service layer (tenant-scoped via `withTenant`/RLS):**
  - `catalog.ts` — doctors, **CRUD layanan**, **jam praktik** (doctor_schedules), **hari libur** (doctor_days_off).
  - `patients.ts` — CRUD pasien, pencarian (nama/telepon/email), **soft delete**, riwayat kunjungan.
  - `appointments.ts` — list per tanggal, **ketersediaan slot**, **create** (validasi jam praktik + hari libur + anti-bentrok), **status lifecycle**, **reschedule**, **catatan kunjungan**. Anti-double-booking dijaga **dua lapis**: cek overlap aplikasi **dan** constraint `EXCLUDE` Postgres (23P01 → `SLOT_TAKEN`).
- **Server actions** — `services`, `patients`, `schedules`, `appointments` (Zod-validated, permission-guarded, `revalidatePath`).
- **API** — `GET /api/appointments/slots` (auth + `appointment:read`, 401/403 untuk anonim/tak berhak).
- **UI:**
  - `/app/services` — tabel + tambah + edit (disclosure) + toggle aktif.
  - `/app/schedules` — jam praktik + hari libur (tambah/hapus).
  - `/app/patients` + `/app/patients/[id]` — daftar + pencarian + tambah; detail dengan edit & riwayat kunjungan.
  - `/app/appointments` — navigasi tanggal (prev/hari ini/next), antrean harian, **pemilih slot live** (fetch API), aksi status sesuai state machine, reschedule, catatan kunjungan.
  - Navigasi sidebar diperluas (Appointment, Pasien, Layanan, Jadwal Dokter).

### Verifikasi (lulus)
- `pnpm typecheck` → 0 error · `pnpm lint` → 0 error · `pnpm build` → sukses (14 route).
- `pnpm test` → **51/51** (unit: slots 6, status 6, validators 11, + sebelumnya; integration: appointments 6, tenant-isolation 2).
- **Integration (DB nyata):** create appointment; **overlap ditolak**; adjacent diizinkan; **di luar jam praktik ditolak**; **state machine** ditegakkan (arrived→completed ditolak, harus via in_progress); **cancel membebaskan slot**.
- **Smoke live (server `next start`):** `/app/services`, `/app/patients`, `/app/schedules`, `/app/appointments` → 200; slots API → 16 slot (09:00 available); slots API anonim → **401**.

### Catatan / perbaikan selama pengujian
- Bug ditemukan & diperbaiki: validasi create appointment **belum** menolak waktu di luar jam praktik (hanya cek overlap) → ditambahkan cek `within window` (`OUTSIDE_HOURS`). Ini menegaskan nilai integration test.
- Bug diperbaiki: `listDoctors` memakai `ANY(${array})` yang gagal serialisasi di postgres-js → diganti `inArray()`.
- Pembuatan appointment mengandalkan constraint DB sebagai otoritas akhir (aman dari race condition).

### Berikutnya
- **M3 — Billing:** paket, subscription, invoice mock, simulasi pembayaran + webhook, quota enforcement.

---

## M3 — Billing & Subscription ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Schema:** `invoices.plan_code` (migrasi `0003`) untuk menautkan invoice ke paket; seed diperbarui.
- **Domain murni:** `src/lib/domain/quota.ts` (`staffQuotaExceeded`, `appointmentQuotaExceeded`, `remaining`, `usageRatio`).
- **Service billing (`src/lib/services/billing.ts`):** `listPlans`, `getBillingState` (paket + status + usage + invoice), `assertCanAddStaff`, `assertCanCreateAppointment`, `subscribe` (free→langsung; berbayar→invoice `open`), `payInvoiceMock` (buat `payments` + bangun payload + **HMAC signature**), `applyPaymentSucceeded` (webhook: invoice→paid, subscription→active, **idempoten**).
- **Webhook signing (`src/lib/services/webhook.ts`):** HMAC-SHA256 via Web Crypto (Node & edge).
- **Mock webhook route:** `POST /api/webhooks/mock` — verifikasi signature, tolak yang tidak valid (401).
- **Quota enforcement** terpasang di jalur nyata: `inviteStaff` (staf) dan `createAppointment` (appointment/bulan) → error `STAFF_QUOTA` / `APPOINTMENT_QUOTA` dengan pesan upgrade.
- **Actions & UI:** `changePlanAction`, `payInvoiceAction` (memanggil `payInvoiceMock` lalu mengirim event bertanda tangan ke webhook sendiri → round-trip nyata); halaman `/app/billing` (paket aktif, usage bar, pilih paket, riwayat invoice, tombol "Bayar (mock)") + item navigasi "Langganan".

### Verifikasi (lulus)
- `typecheck` 0 · `lint` 0 · `build` sukses (16 route, termasuk `/app/billing` & `/api/webhooks/mock`).
- `pnpm test` → **65/65** (unit: quota 4, webhook 4, + sebelumnya; integration: **billing 6**, appointments 6, tenant-isolation 2).
- **Integration billing:** state awal free → **quota staf memblokir** pada batas → subscribe Pro membuat invoice `open` → bayar + webhook → **invoice `paid`, subscription `active`/pro** → kuota staf kembali lolos.
- **Webhook E2E live:** signature valid → `200 {"received":true}` → DB: invoice `paid`, subscription `active`/pro; signature salah → **401**.

### Catatan
- Provider pembayaran **mock** (tanpa uang nyata), dirancang agar mudah ditukar ke Stripe/Midtrans (domain logic terpisah dari transport).
- Webhook idempoten (event ganda tidak menggandakan efek).
- Billing = owner-only (`billing:manage`).
- `getBillingState` melakukan beberapa query lintas tabel (RLS-scoped); aman karena tiap query di-scope tenant + tabel bisnis ber-RLS.

### Berikutnya
- **M4 — Dashboard Analitik & Audit Log:** KPI + grafik dari data nyata, audit log + filter.

---

## M4 — Dashboard Analitik & Audit Log ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Analytics service (`src/lib/services/analytics.ts`):** KPI (appointment hari ini/bulan ini, completed, no-show rate 30 hari, pasien baru, revenue bulan ini, staf & layanan aktif), **trend appointment 14 hari** (zero-filled), **distribusi status 30 hari**, **trend revenue 6 bulan**, **top dokter**. Agregasi via SQL `date_trunc` dengan timezone Asia/Jakarta.
- **Dashboard UI:** kartu KPI + 4 grafik **Recharts** (`src/app/(app)/app/dashboard-charts.tsx`): Area (trend), Pie/Donut (status), Bar (revenue), Bar horizontal (dokter tersibuk). Semua data nyata.
- **Audit service (`src/lib/services/audit.ts`):** `logAudit` (best-effort, tak pernah menggagalkan aksi utama), `listAuditLogs` (filter aktor/aksi/rentang tanggal), `listAuditActors`.
- **Instrumentasi audit** pada aksi sensitif: `auth.login_failed`, `patient.created/updated/deleted`, `appointment.created`, `appointment.status_changed`, `medical_note.created`, `billing.plan_selected` (+ `invoice.paid` dari webhook, `tenant.created`, `staff.invited/joined` dari M1/M3).
- **Halaman `/app/audit`:** tabel aktivitas (waktu, aktor, aksi berwarna, entitas, detail, IP) + filter (aktor, awalan aksi, dari/sampai) + item navigasi.

### Verifikasi (lulus)
- `typecheck` 0 · `lint` 0 · `build` sukses (17 route, termasuk `/app/audit`).
- `pnpm test` → **73/73** (unit + integration: **analytics 4**, **audit 4**, + billing 6, appointments 6, tenant-isolation 2, dst).
- **Integration analytics:** KPI tepat (appointmentsToday=2, no-show 0.25, revenue), trend 14 titik, status breakdown, top dokter, revenue trend 6 titik.
- **Integration audit:** append + filter aksi/aktor + resolusi nama aktor.
- **Smoke live:** `/app` → 200 dengan KPI + grafik (SVG recharts) + revenue; `/app/audit` → 200 dengan filter; data audit seed (3/tenant) tampil.

### Catatan / pelajaran penting (defense-in-depth)
- **Ditemukan lewat test:** query analytics awal hanya mengandalkan **RLS**. Karena test berjalan sebagai **owner DB** (bypass RLS), terungkap bahwa query **tanpa filter `tenant_id` eksplisit** bisa bocor lintas tenant bila role bypass RLS (mis. superuser/owner). **Diperbaiki:** semua query agregasi kini memfilter `tenant_id` eksplisit → RLS jadi lapisan **cadangan**, bukan satu-satunya pengaman. Prinsip ini dicatat di `docs/02-architecture.md`.
- `getDashboardStats` lama (M1) dihapus; digantikan `analytics.getAnalytics`.

### Berikutnya
- **M5 — Booking Publik & Reminder:** halaman `/book/[slug]`, cron reminder H-1 (idempoten), notifikasi in-app + log.

---

## M5 — Public Booking & Reminders ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Rate limiter (`src/lib/utils/rate-limit.ts`):** fixed-window in-memory (swappable ke Upstash), `clientIp()` dari header proxy, `__resetRateLimit()` untuk test.
- **Public booking service (`src/lib/services/public-booking.ts`):** resolve tenant by slug (status active), daftar layanan/dokter **public-safe** (tanpa email), **dedupe pasien by phone**, `createPublicBooking` (createdBy=null, source=public) memakai jalur `createAppointment` bersama (validasi jam, anti-bentrok, quota).
- **Auto-scheduling reminder:** `createAppointment` kini membuat `notification_jobs` H-1 (`onConflictDoNothing`, idempoten); `rescheduleAppointment` memindahkan reminder; `createdBy` nullable.
- **Reminder worker (`src/lib/services/reminders.ts`):** `processDueReminders(now, tenantId?)` — ambil job due, jika appointment masih booked/confirmed & future → buat notifikasi untuk staf aktif + `sent`; jika batal/no-show/lampau → `cancelled`. **Idempoten** (status di-flip atomik dalam transaksi; run ganda tidak menggandakan).
- **API publik:** `GET /api/public/[slug]/slots` (rate limit 30/menit), `POST /api/public/[slug]/book` (rate limit 10/10menit, honeypot, validasi Zod).
- **Cron endpoint:** `POST/GET /api/cron/reminders` — bearer `CRON_SECRET` (401 tanpa auth), memproses reminder global.
- **UI publik:** `/book/[slug]` (stepper 3 langkah: layanan→jadwal→data, slot live, honeypot, responsif) + `/book/[slug]/success`.
- **Notifikasi in-app:** `/app/notifications` (kotak masuk, tandai dibaca, tombol "Jalankan reminder (demo)"), **bell + badge unread** di topbar, item nav.

### Verifikasi (lulus)
- `typecheck` 0 · `lint` 0 · `build` sukses (23 route, termasuk `/book/[slug]`, `/api/public/*`, `/api/cron/reminders`, `/app/notifications`).
- `pnpm test` → **85/85** (unit: rate-limit 4 + sebelumnya; integration: **public-booking 5, reminders 3** + sebelumnya).
- **Integration public booking:** resolve tenant, list layanan/dokter, create booking, **dedupe pasien**, reminder job dibuat, **double-book 409**, slug tak dikenal ditolak.
- **Integration reminders:** job→sent + staf ternotifikasi; **idempotent** (run kedua tidak re-notify); appointment batal → job `cancelled`.
- **E2E live:** `/book/dentalcare-plus` 200; slots API 15 slot; **booking 201** (Scaling Gigi); **duplikat 409**; success page 200; **cron tanpa auth 401**, **dengan auth 200** (`processed:1, sent:1`); `/app/notifications` 200 + bell tampil.

### Catatan
- Rate limiter in-memory (per-instance) — cukup untuk demo; produksi → Upstash Redis (sudah direncanakan di strategi deploy).
- Cron di produksi: Cloudflare Cron Trigger memanggil `/api/cron/reminders` (bearer). Tombol demo memproses tenant saat ini saja.
- Booking publik memakai jalur `createAppointment` yang sama → seluruh aturan (jam praktik, anti-bentrok DB, kuota) otomatis berlaku.

### Berikutnya
- **M6 — REST API & Webhook:** API key per tenant, endpoint `/api/v1/*` (appointments/patients/services), webhook keluar bertanda tangan + retry, dokumentasi OpenAPI.

---

## M6 — REST API & Webhooks ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun
- **Crypto (`src/lib/services/webhook.ts`):** HMAC outgoing signature gaya Stripe (`t=<ts>,v1=<hex>`, verifikasi + anti-replay), **AES-256-GCM** encrypt/decrypt untuk menyimpan signing secret (perlu untuk menandatangani payload keluar), generator API key & webhook secret.
- **API keys (`src/lib/services/api-keys.ts`):** buat (raw ditampilkan sekali, disimpan hash), list, revoke, `authenticateApiKey` (lookup lintas tenant; `api_keys` RLS dimatikan via migrasi `0005`), scopes.
- **Helper `/api/v1` (`src/lib/api/v1-auth.ts`):** `requireApiKey(req, scope)` → 401/403/429 + rate limit per key.
- **REST v1:** `GET /api/v1/services`, `GET/POST /api/v1/patients`, `GET /api/v1/appointments`, `GET /api/v1/appointments/[id]` — semua tenant-scoped + serializer stabil (`src/lib/api/v1-serializers.ts`).
- **Webhook keluar (`src/lib/services/webhook-dispatch.ts`):** endpoint CRUD, `enqueueEventTx` (dipanggil saat `appointment.created`, `appointment.completed`, `invoice.paid`), `deliverDueDeliveries` (POST bertanda tangan, timeout, **retry backoff** 1→2→4… menit, maks 5, log `webhook_deliveries`).
- **Receiver sink demo:** `POST /api/webhooks/sink` (verifikasi signature, 401 jika invalid) — memungkinkan round-trip penuh di portofolio.
- **UI Developer (`/app/developer`):** kelola API key (buat/revoke, tampilkan raw sekali), webhook endpoint (buat/hapus, tampilkan secret sekali), **log pengiriman**, tombol "Kirim webhook tertunda (demo)". Item nav "Developer".
- **OpenAPI 3.1** di `public/openapi.yaml` (disajikan di `/openapi.yaml`).

### Verifikasi (lulus)
- `typecheck` 0 · `lint` 0 · `build` sukses (29 route, termasuk `/api/v1/*`, `/api/webhooks/sink`, `/app/developer`).
- `pnpm test` → **98/98** (unit: webhook-sign/encryption 6 + sebelumnya; integration: **api-v1 4, webhook-dispatch 3** + sebelumnya).
- **Integration webhook:** appointment → delivery `pending`; `deliverDueDeliveries` → `success` 200 + signature valid; endpoint 5xx → **retry** (status pending, attempts+1, responseCode 500).
- **E2E live:** API key dibuat → `GET /api/v1/services|patients|appointments` **200** (data tenant nyata); **tanpa/`bad` key → 401**; webhook appointment → sink **200** (signature valid); sink dengan signature salah → **401**; `/app/developer` 200; `/openapi.yaml` 200.

### Catatan
- Signing secret disimpan **terenkripsi AES-GCM** (bukan plaintext); `secretHash` tetap diisi untuk defensif.
- `api_keys` RLS dimatikan (auth lintas tenant), semua manajemen di-scope `tenant_id` eksplisit (defense-in-depth).
- Rate limit in-memory per-instance (produksi → Upstash). API key rate limit 120/menit.
- Retry webhook dijalankan via cron/manual; di produksi Cloudflare Cron memanggil delivery worker.

### Berikutnya
- **M7 — Hardening & QA:** CSP ketat, review keamanan menyeluruh, audit aksesibilitas & performa, E2E Playwright, regression.

---

## M7 — Hardening & QA ✅ (selesai)

**Tanggal:** 2026.

### Yang dibangun / diperbaiki
- **Security headers + CSP nonce** di `src/middleware.ts`: CSP per-request (`script-src 'self' 'nonce-…' 'strict-dynamic'`, `object-src 'none'`, `base-uri`, `frame-ancestors 'none'`, `upgrade-insecure-requests`), HSTS (prod), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. Next menandai seluruh script dengan nonce (terverifikasi).
- **Dependency hardening:** upgrade `drizzle-orm@0.45.4` (CVE SQL-identifier injection), `postcss@8.5.34` (override), `zod@4.6.7` (memory exhaustion). `pnpm audit --prod` → **0 known vulnerabilities**.
- **Accessibility fixes:** menurunkan token warna semantik (brand/warning/success/info/danger/muted) agar teks di atas tint 10% memenuhi **4.5:1**; axe (WCAG 2.1 AA) → **0 serious/critical** pada login, booking publik, dashboard, appointment.
- **E2E Playwright** (`tests/e2e`): auth & proteksi route, booking publik end-to-end, billing, API auth (401), **security headers/CSP nonce**, access-control redirect, 404, dan **a11y (axe)**.
- **CI diperluas:** job `quality` (lint/typecheck/unit+integration/build/audit) + job `e2e` (Postgres service, migrate+seed, Playwright chromium, upload report). `.gitignore` untuk `test-results/playwright-report`.
- **Dokumentasi QA & Security** lengkap di `docs/08-qa-and-security.md` (mapping OWASP Top 10, temuan & perbaikan, backlog hardening produksi).

### Verifikasi (lulus)
- `typecheck` 0 · `lint` 0 · `build` sukses.
- **Unit + integration: 98/98** (20 file).
- **E2E Playwright: 16/16** (auth 3, booking 1, billing 1, api 3, security 4, a11y 4).
- `pnpm audit --prod` → **No known vulnerabilities found**.
- CSP: nonce unik tiap request; script Next bertanda nonce; header lengkap terkirim.

### Catatan / backlog produksi (didokumentasikan)
- RLS ditegakkan penuh saat app memakai **role non-owner** + `FORCE ROW LEVEL SECURITY` (dev memakai owner → RLS di-bypass; app-layer scoping tetap wajib & teruji).
- Rate limiter in-memory → Upstash di produksi; webhook egress perlu allowlist (SSRF); tambah `tokenVersion` untuk revoke sesi instan; MFA opsional.

### Berikutnya
- **M8 — Deployment & Showcase:** deploy Cloudflare Workers + Neon + Upstash, konfigurasi env produksi, migrasi+seed, smoke test publik, README final, screenshot, **case study portofolio**.

---

## M8 � Deployment & Showcase ? (selesai, LIVE)

**Tanggal:** 2026.

### Yang dibangun
- **Deploy produksi** ke **Netlify** (host Next.js: SSR + API + middleware via @netlify/plugin-nextjs) + **Neon Postgres** (US East / Ohio).
- 
etlify.toml + runtime plugin; env produksi (7 kunci); migrasi + seed data demo ke Neon.
- **Situs live:** https://klinika-ibrl.netlify.app (publik).
- **Screenshot** 10 layar dari situs live (docs/screenshots/) + **case study** (docs/10-case-study.md).

### Insiden & perbaikan selama deploy (nyata)
1. **Login gagal (MissingCSRF)** di produksi ? middleware ikut jalan di /api/* sehingga cookie CSRF ter-set ganda. **Fix:** middleware hanya untuk halaman; header non-CSP pindah ke 
ext.config. Login berhasil.
2. **Build gagal berulang ("didn't build")** ? **Netlify Secrets Scanning** menandai nilai AUTH_URL (URL publik) di README/docs sebagai "secret". **Fix:** SECRETS_SCAN_OMIT_KEYS = "AUTH_URL" di 
etlify.toml.
3. **Halaman lambat (~7 detik)** ? fungsi Netlify (US/Ohio) ? DB Neon (Singapura) beda benua. **Fix berlapis:**
   - Konsolidasi query dashboard **12 ? 2 round-trip** + batch notes (kurangi N+1).
   - **Pindah Neon ke US East (Ohio)** = region sama dgn fungsi ? latensi hilang.
   - Hasil: **/app 7.717 ms ? ~0,5�0,8 dtk (~10�)**, appointments 4,3?0,8 dtk, slots API 4,2?0,5 dtk.
4. **Env DATABASE_URL** perlu diisi di kolom **"Live app"** (bukan "Your computer") pada UI Netlify baru.

### Verifikasi (live)
- Landing/login/register/booking 200; /app anonim 307; klinik tak dikenal 404; API tanpa key 401; CSP nonce aktif.
- Login owner + dashboard (data nyata) + **booking publik 201** + duplikat 409 � semua di DB US.
- **0 known dependency vulnerabilities**; 98 unit+integration + 16 E2E hijau (lokal/CI).

### Catatan
- Region fungsi Netlify bisa diganti (mis. sin) **hanya di plan Pro** ? tidak dipakai (aturan gratis). Solusi gratis: **colocate DB ke US** (dilakukan).
- Neon lama (Singapura) boleh dihapus setelah yakin; data sudah dimigrasi & diverifikasi.

### Berikutnya
- **Proyek #2** (dari roadmap 20 proyek) � mis. BMS Inventory+POS / CRM / Marketplace.
