# Klinika — Product Brief (Proyek #1 JDS Portfolio)

> **Status:** DRAFT untuk review — belum masuk implementasi.
> **Produk:** Klinika — *Clinic Operations & Patient Scheduling Platform* (SaaS multi-tenant).
> **Pemilik portofolio:** Juwantara Digital Studio (JDS).
> **Tanggal:** 2026.

---

## 1. Ringkasan Satu Paragraf

Klinika adalah platform SaaS multi-tenant yang membantu klinik kecil dan praktik layanan kesehatan (dokter umum, gigi, fisioterapi, kecantikan medis) mengelola **jadwal pasien, catatan kunjungan, staf, layanan, langganan, dan tagihan** dalam satu sistem terintegrasi. Klinika menggantikan pengelolaan manual (buku, WhatsApp, spreadsheet) dengan alur kerja digital yang mencegah jadwal bentrok, menekan angka pasien tidak hadir (*no-show*) lewat pengingat otomatis, menyediakan data operasional yang akurat, dan tetap terjangkau lewat model langganan.

Produk ini sekaligus menjadi **etalase kemampuan engineering JDS**: multi-tenant data isolation, RBAC granular, subscription/billing lifecycle, scheduled background jobs, audit logging, REST API + webhook, dan dashboard analitik dari data nyata.

---

## 2. Latar Belakang & Masalah

Klinik dan praktik kecil di Indonesia umumnya mengelola operasional secara manual:

- **Jadwal bentrok / double booking** karena tidak ada kalender terpusat per-dokter.
- **Tingkat no-show tinggi** (pasien lupa jadwal) → kursi praktik kosong, pendapatan hilang.
- **Data pasien & riwayat tercecer** di buku/HP staf → sulit dilacak, rawan hilang.
- **Tidak ada visibilitas bisnis** (jumlah kunjungan, pendapatan, utilisasi dokter) untuk pengambilan keputusan.
- **Solusi EMR enterprise mahal** dan terlalu kompleks untuk klinik kecil.

**Peluang:** pasar UMKM kesehatan besar, kebutuhan nyata, dan model SaaS berulang (nilai kontrak tertinggi di katalog Fastwork JDS: hingga Rp120 jt untuk Enterprise SaaS).

---

## 3. Visi & Tujuan Produk

**Visi:** "Sistem operasional klinik yang sederhana, aman, dan terjangkau — bisa dijalankan dari browser mana pun."

**Tujuan terukur (12 bulan):**
1. Menunjukkan **studi kasus SaaS kelas produksi** di portofolio JDS (tujuan utama portofolio).
2. Mengurangi no-show klinik pengguna hingga **≥30%** (via pengingat otomatis) — metrik demo.
3. Waktu setup klinik baru **< 10 menit** (onboarding).
4. Tersedia **demo account** yang bisa dicoba calon klien tanpa setup.

---

## 4. Target Pengguna (Persona)

| Persona | Peran sistem | Kebutuhan utama | Pain point |
|---|---|---|---|
| **Owner / Admin Klinik** | `owner`, `admin` | Lihat performa, kelola staf/layanan, atur langganan | Tidak tahu kondisi bisnis; sulit audit |
| **Dokter / Terapis** | `doctor` | Jadwal & antrean hari ini, catatan kunjungan | Jadwal kacau; admin manual |
| **Resepsionis / Front-desk** | `receptionist` | Booking, check-in, tagihan | Double booking; input berulang |
| **Pasien** | `patient` (portal ringan) | Booking online, pengingat, riwayat | Susah menghubungi klinik; lupa jadwal |

---

## 5. Model Bisnis (SaaS)

- **Multi-tenant**: satu platform, banyak organisasi (tenant), data terisolasi per tenant.
- **Paket langganan** (indikatif):

| Paket | Harga (demo) | Batas staf | Appointment/bln | Fitur kunci |
|---|---|---|---|---|
| **Free (Trial)** | Rp0 | 3 | 50 | Booking, 1 dokter, dashboard dasar |
| **Pro** | Rp199k/bln | 15 | 1.000 | Multi-dokter, pengingat, laporan, audit |
| **Clinic** | Rp499k/bln | 50 | 5.000 | Semua + API key, webhook, ekspor, prioritas |

- **Billing:** implementasi **provider mock + simulasi webhook** (gratis) yang dirancang agar mudah ditukar ke Stripe/Midtrans tanpa mengubah domain logic. **Tidak ada transaksi uang nyata** di portofolio.

---

## 6. Ruang Lingkup (Scope)

### Termasuk (MVP fungsional)
1. Auth & onboarding organisasi (tenant) + undang staf.
2. Multi-tenant isolation (backend-enforced + Postgres RLS).
3. RBAC: Owner, Admin, Doctor, Receptionist, Patient.
4. Manajemen layanan & jam praktik dokter.
5. Penjadwalan appointment (kalender, slot, anti-bentrok, status lifecycle).
6. Manajemen pasien + riwayat kunjungan + catatan (akses ketat + audit).
7. Billing/subscription (mock) + invoice + quota enforcement.
8. Pengingat otomatis (cron) + notifikasi in-app (email disimulasikan/log).
9. Dashboard analitik dari data nyata (KPI + grafik).
10. Audit log.
11. Halaman booking publik per-tenant.
12. REST API + API key + webhook (mewakili layanan integrasi JDS).
13. Bilingual UI (ID/EN) + demo data realistis.

### Tidak termasuk (Out of scope MVP)
- Pembayaran uang nyata / integrasi gateway live.
- Rekam medis elektronik klinis lengkap (diagnosis/resep/obat) — hanya catatan kunjungan ringan.
- Telemedicine / video call.
- Aplikasi mobile native (web responsif saja).
- Fitur AI (ditunda ke proyek AI tersendiri — keputusan user).

---

## 7. Metrik Keberhasilan (Demo)

- **Fungsional:** semua alur inti berfungsi dengan data nyata; semua tombol/navigasi bekerja.
- **Isolasi tenant:** teruji (tidak ada kebocoran lintas tenant).
- **Performa:** p95 query umum < 500 ms; Lighthouse Performance ≥ 90 (halaman marketing).
- **Aksesibilitas:** WCAG 2.2 AA untuk alur inti.
- **Dokumentasi:** README, setup guide, demo account, screenshot, case study tersedia.

---

## 8. Prinsip Desain Produk

1. **Sederhana untuk front-desk** — alur booking & check-in ≤ 3 klik.
2. **Aman secara default** — isolasi tenant & permission divalidasi di server, bukan UI.
3. **Data nyata, bukan dekorasi** — semua angka dashboard berasal dari DB.
4. **Konsisten & aksesibel** — design system tunggal, kontras & keyboard-friendly.
5. **Bilingual tanpa friksi** — ID/EN, default ID, mudah dialihkan.

---

## 9. Risiko Produk & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Free tier DB/CPU terbatas | Demo melambat saat beban | Arsitektur edge + cache (Upstash), query ter-index, render statis untuk halaman marketing |
| ToS komersial host | Kepatuhan | Pakai Cloudflare (diizinkan komersial) |
| Scope creep fitur klinis | Telat selesai | MVP ketat; fitur klinis lanjutan di luar scope |
| Data pasien sensitif | Privasi | Akses ketat + audit + enkripsi at-rest (Neon) + RLS |

---

## 10. Referensi Riset (sumber standar desain/fungsi)

- Stripe Billing — https://stripe.com/billing (subscription lifecycle, invoice, pricing table)
- Linear — https://linear.app (IA, command palette, micro-interaction)
- Vercel Dashboard — https://vercel.com (onboarding, empty states, role switcher)
- Clerk — https://clerk.com (pola auth/org management)
- Cal.com — https://cal.com (booking/scheduling multi-tenant open-source)
- Odoo — https://www.odoo.com (taksonomi modul bisnis)
- Square Dashboard — https://squareup.com/dashboard (UX POS/kasir, laporan harian)
- Tremor — https://tremor.so (komponen chart/dashboard)
- Radix UI — https://www.radix-ui.com & shadcn/ui — https://ui.shadcn.com (aksesibilitas & komposisi komponen)
- WCAG 2.2 Quick Reference — https://www.w3.org/WAI/WCAG22/quickref/

> Semua referensi dipakai sebagai *standar & pola*, **bukan** untuk disalin. Identitas visual Klinika dirancang orisinal.
