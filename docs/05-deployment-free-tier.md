# Klinika — Free-Tier Deployment Strategy

> **Status:** ✅ **Jalur yang DIPILIH untuk portofolio: Netlify (host Next.js) + Neon (Postgres).**
> Lihat panduan langkah-demi-langkah untuk pemula: **`docs/09-deploy-guide.md`**.
> Dokumen ini tetap menyimpan analisis lengkap opsi & alternatif (Cloudflare/Upstash, dsb.)
> sebagai referensi. Netlify dipilih karena menjalankan Next.js (SSR/API/middleware) **tanpa ubah kode**,
> gratis, dan paling mudah bagi pengguna baru.
>
> **Prinsip:** benar-benar gratis, **diizinkan untuk komersial**, tidak mengorbankan keamanan/kualitas.

---

## 1. Ringkasan Keputusan

| Kebutuhan | Layanan | Free tier (fakta resmi) | Kenapa dipilih |
|---|---|---|---|
| Host Next.js (web+API) | **Cloudflare Workers / Pages** | 100k req/hari; 10ms CPU/req; 100 Workers/akun | Diizinkan komersial; tanpa cold-start; global edge |
| Database | **Neon Postgres** | 0.5–1 GB storage; 100 CU-jam/proyek/bln; scale-to-zero | Postgres + RLS + branching; permanen gratis |
| Cache & rate limit | **Upstash Redis** | 250 MB data; 500k command/bln; 10 GB bandwidth | Serverless, bayar-per-pakai, region Vercel/CF |
| Cron (reminder/webhook retry) | **Cloudflare Cron Triggers** | 5 cron/akun (Free) | Menyatu dengan Workers |
| File storage (opsional) | **Cloudflare R2** | 10 GB storage; no egress fee | Murah, tanpa biaya keluar |
| Error monitoring | **Sentry** | Free (kuota error terbatas) | Deteksi error produksi |
| CI/CD | **GitHub Actions** | 2.000 menit/bln (private) | Lint/test/build otomatis |
| Domain | `*.workers.dev` / `*.pages.dev` | Gratis | Subdomain gratis (domain kustom opsional, berbayar) |

---

## 2. Kenapa BUKAN opsi lain (alasan berbasis fakta)

| Opsi | Kendala |
|---|---|
| **Vercel Hobby** | Gratis, tapi ditujukan **non-komersial personal**. Untuk portofolio komersial JDS → risiko ToS. (Bisa jadi alternatif demo, bukan utama.) |
| **Render Free** | Web service **spin-down 15 menit** → cold start ~50 detik; **Free Postgres kedaluwarsa 30 hari**. Tidak layak untuk portofolio yang harus selalu hidup. |
| **Railway** | Bukan lagi free permanen (hanya kredit trial). |
| **Supabase Free** | Postgres+Auth+Storage bagus, tapi **proyek pause setelah 7 hari inaktif** → demo bisa mati. Kandidat cadangan, bukan utama. |
| **Netlify Free** | SSR Next.js didukung, tapi berbasis **credit (300/bln)** — cepat habis untuk API aktif. Alternatif ringan. |
| **AI API berbayar** | **Tidak dipakai** tanpa persetujuan; fitur AI ditunda. |

---

## 3. Arsitektur Deployment

```
GitHub repo ──push──> GitHub Actions (lint, typecheck, test, build)
                          │
                          ▼
                  Cloudflare Workers Build (OpenNext adapter)
                          │  deploy
                          ▼
        ┌───────────────────────────────────────────┐
        │  Cloudflare Workers (Next.js runtime)      │
        │  - SSR/RSC, Route Handlers /api/v1         │
        │  - Cron Triggers → reminder & retry        │
        └───────┬───────────────┬──────────────┬─────┘
                │               │              │
         Neon Postgres     Upstash Redis    Cloudflare R2
         (pooled conn)     (rate/cache)     (file, opsional)
```

- **Secrets** disimpan di Cloudflare (encrypted env): `DATABASE_URL`, `AUTH_SECRET`, `UPSTASH_*`, `WEBHOOK_SECRET`, dsb.
- **Migrasi DB** dijalankan via `drizzle-kit` di CI/deploy step (bukan saat request).
- **Cron** memanggil Worker terjadwal untuk memproses tabel `jobs` (idempoten).

---

## 4. Batasan & Mitigasi (jujur)

| Batasan | Dampak | Mitigasi |
|---|---|---|
| Workers Free **10ms CPU/req** | SSR berat bisa melebihi | RSC ringan, cache agresif (Upstash + HTTP cache), render statis halaman marketing; hindari komputasi berat di request |
| Neon Free **scale-to-zero** (wake ~ratusan ms) | Request pertama setelah idle sedikit lebih lambat | Connection pooling; keep-warm opsional via cron ringan; cache read |
| Neon Free **0.5–1 GB** storage | Cukup untuk demo; bukan produksi besar | Seed terkontrol; tidak menyimpan file besar di DB (pakai R2) |
| Upstash **500k cmd/bln** | Cukup untuk demo | Cache cerdas; kurangi round-trip |
| Cloudflare **100k req/hari** | Cukup untuk portofolio | Rate limit & cache |
| **Batas request body** (100MB Free) | Upload file besar | Batasi ukuran upload; simpan di R2 |

> Jika nanti butuh SSR lebih berat / DB lebih besar tanpa biaya: pertimbangkan **Netlify Free** (frontend) + API terpisah, atau **Supabase** (cadangan). Semua keputusan biaya besar akan dimintakan persetujuan lebih dulu.

---

## 5. Checklist Go-Live

- [ ] Env produksi lengkap & aman (tanpa secret di repo).
- [ ] Migrasi DB + seed demo dijalankan.
- [ ] RLS aktif & diuji.
- [ ] Rate limit & header keamanan aktif.
- [ ] Cron trigger terdaftar & teruji (idempoten).
- [ ] Smoke test alur inti di URL publik.
- [ ] Sentry menerima error.
- [ ] Backup/ekspor data demo (opsional).
- [ ] Dokumentasi deploy di README.

---

## 6. Biaya

**Rp0** untuk operasional demo portofolio selama pemakaian dalam batas free tier. Tidak ada langganan/domain berbayar tanpa persetujuan.
