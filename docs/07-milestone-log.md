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
