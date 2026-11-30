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
