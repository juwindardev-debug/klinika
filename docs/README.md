# Klinika — Spesifikasi Proyek #1 (JDS Portfolio)

Folder `docs/` berisi **spesifikasi lengkap Tahap 3 (Product Specification) & Tahap 4 (Design System)** untuk Proyek #1 Juwantara Digital Studio.

> ⚠️ **Status: MENUNGGU PERSETUJUAN.** Belum ada implementasi/koding aplikasi. Dokumen ini untuk direview.

## Urutan baca
1. `00-product-brief.md` — ringkasan produk, masalah, target, model bisnis, referensi.
2. `01-prd.md` — functional & non-functional requirements, user stories, sitemap, flow, acceptance criteria.
3. `02-architecture.md` — tech stack + alasan, arsitektur, RBAC matrix, keamanan, struktur repo, ADR.
4. `03-database-design.md` — ERD, tabel, DDL inti, RLS, index, seed.
5. `04-design-system.md` — arah visual, color/typography tokens, komponen, layout, motion, a11y, i18n, wireframe.
6. `05-deployment-free-tier.md` — strategi deployment gratis (Cloudflare+Neon+Upstash), batasan & mitigasi.
7. `06-roadmap-qa.md` — milestone, rencana QA berlapis, CI/CD, Definition of Done.

## Ringkasan keputusan (dari user)
- Konsep: **SaaS Klinik multi-tenant** (clinic operations + scheduling + billing).
- Stack: **Next.js 15 + TypeScript + Tailwind + shadcn/ui + Drizzle + Auth.js + PostgreSQL(Neon) + Upstash**.
- Hosting: **Cloudflare Workers/Pages** (aman untuk komersial).
- Bahasa: **Bilingual ID/EN**.
- Fitur AI: **ditunda** ke proyek tersendiri.

## Langkah berikut
Setelah dokumen disetujui → mulai **M0 (scaffold repo + CI)** lalu lanjut per milestone (lihat `06-roadmap-qa.md`).
