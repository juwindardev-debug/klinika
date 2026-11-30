# Klinika — Product Requirements Document (PRD)

> **Status:** DRAFT untuk review. Belum implementasi.
> Melengkapi `00-product-brief.md`.

---

## 1. Ringkasan Fungsional

Klinika terdiri dari tiga area:
1. **Marketing / Public** — landing page + halaman booking publik per-tenant.
2. **Application (tenant-scoped)** — dashboard operasional untuk staf klinik.
3. **Platform Admin (super-admin)** — pengelolaan tenant & paket (internal JDS).

---

## 2. Functional Requirements

Format: `FR-xx` dengan prioritas **M** (Must), **S** (Should), **C** (Could).

### 2.1 Authentication & Onboarding
- **FR-01 (M)** Registrasi pemilik → membuat akun + organisasi (tenant) baru + trial Free 14 hari.
- **FR-02 (M)** Login dengan email+password (sesi DB, cookie httpOnly, Argon2id). Mendukung logout & logout-all.
- **FR-03 (M)** Undang staf via email (token undangan; email disimulasikan/log). Staf menerima role saat menerima undangan.
- **FR-04 (S)** Reset password via token.
- **FR-05 (S)** Verifikasi email (token; email disimulasikan).
- **FR-06 (C)** Remember-me & session expiry.

### 2.2 Multi-Tenancy & RBAC
- **FR-07 (M)** Setiap data bisnis di-scope ke `tenant_id`; akses lintas tenant ditolak di backend.
- **FR-08 (M)** Role: `owner`, `admin`, `doctor`, `receptionist`, `patient`; permission map divalidasi server-side (lihat matriks di `02-architecture.md`).
- **FR-09 (M)** Owner dapat mengelola role staf; tidak bisa menghapus owner terakhir.
- **FR-10 (S)** Postgres RLS sebagai lapisan isolasi kedua.

### 2.3 Manajemen Layanan & Jadwal Dokter
- **FR-11 (M)** CRUD layanan (nama, durasi, harga, aktif/nonaktif) per tenant.
- **FR-12 (M)** Set jam praktik per dokter (hari, jam mulai/selesai, durasi slot).
- **FR-13 (S)** Blokir tanggal/libur (doctor day-off).

### 2.4 Penjadwalan Appointment
- **FR-14 (M)** Buat appointment (pasien, dokter, layanan, waktu); sistem menolak jika slot bentrok/penuh.
- **FR-15 (M)** Status lifecycle: `booked → confirmed → arrived → in_progress → completed` + `cancelled`, `no_show`.
- **FR-16 (M)** Reschedule & cancel (dengan alasan).
- **FR-17 (M)** Tampilan kalender (harian/mingguan) + daftar antrean hari ini.
- **FR-18 (S)** Cegah booking di masa lalu & di luar jam praktik.
- **FR-19 (S)** Cek bentrok berdasarkan durasi layanan (overlap detection).

### 2.5 Manajemen Pasien
- **FR-20 (M)** CRUD pasien (nama, kontak, tanggal lahir, catatan) per tenant.
- **FR-21 (M)** Riwayat kunjungan pasien (list appointment + status).
- **FR-22 (M)** Catatan kunjungan (medical note) ringan; akses hanya untuk role berwenang; setiap akses perubahan tercatat di audit.
- **FR-23 (S)** Pencarian & filter pasien.

### 2.6 Billing & Subscription
- **FR-24 (M)** Paket (Free/Pro/Clinic) + status subscription (trialing/active/past_due/canceled).
- **FR-25 (M)** Generate invoice (mock) saat upgrade; simulasi pembayaran + webhook provider mock → update status.
- **FR-26 (M)** Quota enforcement: jumlah staf & appointment/bulan sesuai paket; blok aksi bila melebihi (dengan pesan jelas).
- **FR-27 (S)** Halaman kelola langganan (upgrade/downgrade/cancel).
- **FR-28 (C)** Riwayat invoice & unduh PDF (dibuat server-side).

### 2.7 Pengingat & Notifikasi
- **FR-29 (M)** Cron harian membuat job pengingat H-1 untuk appointment `booked/confirmed`.
- **FR-30 (M)** Notifikasi in-app (bell) + log pengiriman (email disimulasikan).
- **FR-31 (S)** Retry pengiriman gagal + status job.

### 2.8 Dashboard & Analitik
- **FR-32 (M)** KPI dari data nyata: appointment hari ini, no-show rate, revenue (dari invoice lunas), utilisasi dokter, pasien baru.
- **FR-33 (M)** Grafik: appointment per hari (7/30 hari), distribusi status, revenue tren.
- **FR-34 (S)** Filter rentang tanggal.

### 2.9 Audit Log
- **FR-35 (M)** Catat aksi sensitif: login, perubahan role, akses/ubah catatan pasien, perubahan billing.
- **FR-36 (S)** Filter audit by actor, aksi, tanggal.

### 2.10 Public Booking
- **FR-37 (M)** Halaman publik `/book/[tenantSlug]`: pilih layanan → dokter → slot tersedia → isi data → konfirmasi.
- **FR-38 (S)** Rate limit + anti-spam (captcha ringan / honeypot) pada form publik.
- **FR-39 (S)** SEO dasar + Open Graph untuk halaman publik.

### 2.11 API & Integrasi
- **FR-40 (M)** REST API (v1) dengan API key per tenant; endpoint: appointments, patients, services (read/write terbatas).
- **FR-41 (M)** Webhook endpoint: kirim event (appointment.created, appointment.completed, invoice.paid) dengan signature HMAC + retry.
- **FR-42 (S)** Dokumentasi API (OpenAPI/Swagger).

### 2.12 Internasionalisasi
- **FR-43 (M)** Bilingual ID/EN; default ID; switch bahasa persisten.
- **FR-44 (S)** Format tanggal/uang sesuai locale.

---

## 3. Non-Functional Requirements

- **NFR-01 Performance:** p95 query umum < 500 ms; dashboard < 1.5 s (data cached bila perlu).
- **NFR-02 Scalability:** arsitektur modular monolith; query ter-index; siap multi-tenant.
- **NFR-03 Security:** lihat `02-architecture.md` (validasi, CSRF/Origin, rate limit, Argon2id, header keamanan, RLS, audit).
- **NFR-04 Accessibility:** WCAG 2.2 AA untuk alur inti (kontras, keyboard, fokus, label).
- **NFR-05 Responsive:** desktop ≥1280, tablet 768–1279, mobile ≤767.
- **NFR-06 Reliability:** error handling konsisten; tidak ada crash pada input tak valid.
- **NFR-07 Maintainability:** TypeScript strict, lint, modular, dokumentasi.
- **NFR-08 Observability:** log terstruktur + error tracking (Sentry).
- **NFR-09 i18n:** tidak ada string hardcoded di komponen.
- **NFR-10 Data:** demo seed realistis; tidak ada data pribadi nyata.

---

## 4. User Stories (contoh kunci)

- **US-01** Sebagai *owner*, saya ingin mendaftar dan membuat organisasi klinik agar bisa mulai mengelola jadwal, dalam < 10 menit.
- **US-02** Sebagai *resepsionis*, saya ingin membuat appointment tanpa bentrok agar tidak terjadi double booking.
- **US-03** Sebagai *dokter*, saya ingin melihat antrean hari ini agar tahu siapa pasien berikutnya.
- **US-04** Sebagai *pasien*, saya ingin booking online dan menerima pengingat agar tidak lupa.
- **US-05** Sebagai *owner*, saya ingin melihat no-show rate & revenue agar bisa mengevaluasi operasional.
- **US-06** Sebagai *owner*, saya ingin meng-upgrade paket agar kuota staf bertambah.
- **US-07** Sebagai *developer klien*, saya ingin API key agar bisa integrasi appointment ke sistem lain.
- **US-08** Sebagai *admin*, saya ingin audit log agar bisa melacak siapa mengubah data sensitif.

---

## 5. Sitemap

```
/                          → Landing (marketing, bilingual)
/book/[tenantSlug]         → Booking publik per-tenant
/login, /register          → Auth
/verify, /reset            → Email verify / reset password

/app                       → Dashboard (tenant-scoped)
/app/appointments          → Kalender & antrean
/app/patients              → Daftar pasien
/app/patients/[id]         → Detail + riwayat + catatan
/app/services              → Layanan
/app/staff                 → Staf & role
/app/schedules             → Jam praktik dokter
/app/billing               → Langganan & invoice
/app/audit                 → Audit log
/app/settings              → Profil klinik, bahasa, API keys, webhook

/admin                     → Platform admin (super): tenant & paket
```

---

## 6. User Flows (inti)

**A. Onboarding (Owner)**
Register → buat organisasi (nama, slug, zona waktu) → trial Free aktif → wizard: tambah layanan → tambah dokter (undang) → set jam praktik → selesai → dashboard.

**B. Booking (Pasien publik)**
`/book/[slug]` → pilih layanan → pilih dokter → lihat slot tersedia → isi data (nama, kontak) → submit → appointment `booked` → pengingat dijadwalkan.

**C. Operasional harian (Resepsionis/Dokter)**
Dashboard → antrean hari ini → check-in (`arrived`) → dokter mulai (`in_progress`) → selesai (`completed`) → catatan kunjungan → invoice (opsional).

**D. Upgrade langganan (Owner)**
Billing → pilih Pro → generate invoice (mock) → simulasi bayar → webhook → subscription `active` → kuota bertambah.

**E. Integrasi (Developer klien)**
Settings → buat API key → panggil REST API → (opsional) daftarkan webhook URL → terima event bertanda tangan.

---

## 7. Acceptance Criteria (contoh, ringkas)

- **AC-01:** Dua tenant berbeda tidak dapat saling melihat data meski menebak ID (uji IDOR) — semua endpoint menolak.
- **AC-02:** Membuat appointment pada slot terisi ditolak dengan pesan jelas (HTTP 409).
- **AC-03:** Menambah staf melebihi kuota paket diblokir dengan pesan upgrade.
- **AC-04:** Cron pengingat membuat tepat 1 job per appointment H-1 (idempoten).
- **AC-05:** Angka KPI dashboard sama dengan hasil query agregasi DB (bukan angka statis).
- **AC-06:** Semua teks UI tersedia dalam ID & EN; switch bahasa persisten.

> Acceptance criteria detail per fitur akan disempurnakan di file milestone (`06-roadmap-qa.md`).
