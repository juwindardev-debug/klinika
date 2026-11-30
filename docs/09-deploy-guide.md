# Panduan Deploy Klinika (untuk pemula) — GRATIS

Panduan ini menuntun Anda **dari nol** sampai aplikasi Klinika **online** dan bisa dibuka publik — semua **gratis**, tanpa kartu kredit.

**Yang akan kita pakai (semuanya gratis):**
- 🗄️ **Neon** → database PostgreSQL.
- 🌐 **Netlify** → hosting aplikasi Next.js (SSR, API, middleware jalan otomatis).
- 🐙 **GitHub** → menyimpan kode (Netlify mengambil kode dari sini).

> Tidak perlu install apa pun di komputer untuk proses akun & deploy. Kita hanya butuh browser.
> Kita **belum** memakai Upstash (Redis) dulu — untuk demo, rate limiter memakai memori (aman untuk portofolio). Bisa ditambahkan nanti.

---

## Ringkasan alur (5 bagian)

1. **Push kode ke GitHub** (gudang kode).
2. **Buat database di Neon** → dapat 1 baris `DATABASE_URL`.
3. **Hubungkan repo ke Netlify** + isi environment variables → di-deploy otomatis.
4. **Siapkan database produksi** (migrasi + data demo) dari komputer Anda.
5. **Tes** aplikasi yang sudah online.

Ikuti berurutan. Setiap langkah ada "apa yang harus terlihat" supaya Anda yakin berhasil.

---

## Bagian 1 — Push kode ke GitHub

1. Buat akun di **https://github.com** (gratis).
2. Install **GitHub Desktop** (paling mudah, tanpa terminal): **https://desktop.github.com** → install → login.
3. Buka GitHub Desktop → menu **File → Add local repository…** → pilih folder:
   `D:\Projects\portofolio-001`
4. Jika muncul "not a git repository", klik **create a repository** → nama `klinika` → **Create repository**.
5. Klik tombol **Publish repository** (pojok kanan atas).
   - **PENTING:** biarkan **tidak** mencentang "Keep this code private" jika ingin Netlify gratis mengaksesnya (atau centang private — Netlify tetap bisa dengan izin — namun paling mudah **Public** untuk portofolio). Pilih **Public**.
6. **Apa yang harus terlihat:** repository Anda muncul di `https://github.com/NAMA_ANDA/klinika`.

> ⚠️ File `.env` (berisi rahasia) **tidak ikut** ter-push (sudah di-ignore). Aman.

---

## Bagian 2 — Buat database di Neon (gratis)

1. Buka **https://neon.com** → **Sign up** (boleh pakai akun Google/GitHub).
2. Klik **Create project**.
   - **Project name:** `klinika`
   - **Postgres version:** biarkan default (16/17)
   - **Region:** pilih yang dekat, mis. **Singapore** atau **AWS ap-southeast-1** (untuk Indonesia).
3. Setelah project dibuat, buka **Connection string / Connect** di dashboard.
   - Pilih **Connection string**, **Node.js**, dan pastikan opsi **"Pooled connection"** aktif.
   - Salin string yang bentuknya seperti:
     ```
     postgresql://USER:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
     ```
   - **Simpan** ini — nanti menjadi `DATABASE_URL`.

> ❗ Pastikan ada `sslmode=require` di akhir. Jika belum, tambahkan `?sslmode=require`.

---

## Bagian 3 — Deploy ke Netlify (gratis)

1. Buka **https://app.netlify.com** → **Sign up** (pakai akun GitHub Anda — paling mudah).
2. Klik **Add new site → Import an existing project → Deploy with GitHub**.
3. Izinkan Netlify mengakses GitHub Anda, lalu **pilih repo `klinika`**.
4. Netlify akan mendeteksi pengaturan build (dari `netlify.toml`):
   - **Build command:** `pnpm build`
   - **Publish directory:** `.next`
   - Biarkan apa adanya.
5. **Sebelum klik Deploy**, klik **"Add environment variables"** dan tambahkan **satu per satu** (nama ⇒ nilai):

   | Nama variabel | Nilai (cara mengisi) |
   |---|---|
   | `DATABASE_URL` | Tempel connection string Neon dari Bagian 2 |
   | `AUTH_SECRET` | String acak panjang (lihat cara membuat di bawah) |
   | `AUTH_URL` | **URL situs Netlify Anda**, mis. `https://klinika-abc123.netlify.app` (boleh diisi setelah deploy pertama — lihat catatan) |
   | `WEBHOOK_SECRET` | String acak panjang |
   | `WEBHOOK_SINK_SECRET` | String acak panjang (catat nilainya) |
   | `WEBHOOK_ENC_KEY` | String acak panjang (catat nilainya — **harus sama** saat seed) |
   | `CRON_SECRET` | String acak panjang |

   **Cara membuat string acak** (buka https://www.random.org/strings/ → pilih 32 karakter, atau jalankan di PowerShell):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```
   Jalankan 4–5 kali untuk mendapat beberapa nilai berbeda.

   > 📌 **Catatan `AUTH_URL`:** pertama kali Anda belum tahu URL-nya. Lakukan deploy pertama dengan `AUTH_URL` sementara = `https://CONTOH.netlify.app` (atau kosongkan dulu), **lalu** setelah deploy selesai lihat URL asli Anda (di dashboard Netlify, mis. `https://klinika-abc123.netlify.app`), lalu **perbarui** `AUTH_URL` di **Site settings → Environment variables** dan lakukan **Deploys → Trigger deploy → Clear cache and deploy site**. Ini penting agar tombol "Bayar (mock)" dan webhook demo bekerja.

6. Klik **Deploy site**. Tunggu ±2–4 menit (build pertama agak lama).
7. **Apa yang harus terlihat:** Netlify menampilkan **"Site deploy successful"** dan URL situs Anda.

> Jika build gagal, lihat **Deploys → klik deploy terakhir → Deploy log**. Sering kali hanya karena env var kurang. Kirimkan isi log ke saya jika perlu.

---

## Bagian 4 — Siapkan database produksi (migrasi + data demo)

Database Neon masih kosong. Kita isi skema + data demo **dari komputer Anda** (satu kali), menunjuk ke Neon. Buka **PowerShell** di folder proyek (`D:\Projects\portofolio-001`) lalu jalankan **satu blok** berikut (ganti nilai bertanda `<...>`):

```powershell
$env:DATABASE_URL="<CONNECTION_STRING_NEON_ANDA>"
$env:AUTH_URL="https://<URL-NETLIFY-ANDA>.netlify.app"
$env:WEBHOOK_ENC_KEY="<WEBHOOK_ENC_KEY_YANG_SAMA_DENGAN_NETLIFY>"
$env:WEBHOOK_SINK_SECRET="<WEBHOOK_SINK_SECRET_YANG_SAMA_DENGAN_NETLIFY>"

pnpm db:migrate
pnpm db:seed
```

Penjelasan:
- `db:migrate` membuat semua tabel + RLS + constraint.
- `db:seed` mengisi 3 klinik demo, 10 user, ~305 appointment, dsb.
- **Penting:** `AUTH_URL`, `WEBHOOK_ENC_KEY`, `WEBHOOK_SINK_SECRET` **harus sama** dengan yang Anda isi di Netlify supaya fitur webhook & pembayaran demo berfungsi.

**Apa yang harus terlihat:** muncul `✔ Seed complete.` dan ringkasan jumlah data.

> Jika `pnpm` tidak dikenal, jalankan dulu `npm install -g pnpm`. Jika muncul error koneksi, pastikan `DATABASE_URL` memakai `-pooler` dan `?sslmode=require`.

---

## Bagian 5 — Tes aplikasi online

Buka URL Netlify Anda, lalu uji:

| Uji | Cara | Harapan |
|---|---|---|
| Landing | buka `/` | Halaman Klinika tampil |
| Login | `/login` → `owner@sehatbersama.test` / `Password123!` | Masuk ke dashboard |
| Dashboard | setelah login | KPI + grafik tampil (data nyata) |
| Booking publik | `/book/dentalcare-plus` | Bisa pilih layanan → slot → konfirmasi |
| API | buka `/api/v1/services` | Muncul `{"error":"unauthorized",...}` (401) — benar, karena butuh API key |
| Keamanan | tekan F12 → Network → lihat header `content-security-policy` | Ada nonce CSP |

**Akun demo (semua user password `Password123!`):**
- Owner: `owner@sehatbersama.test`
- Owner klinik lain: `owner@dentalcare.test`, `owner@physiocare.test`

---

## Troubleshooting cepat

| Gejala | Solusi |
|---|---|
| Build Netlify gagal "DATABASE_URL is not set" | Tambah env var `DATABASE_URL` di Netlify, redeploy |
| Halaman error 500 / "relation does not exist" | Bagian 4 (migrasi) belum dijalankan untuk DB Neon |
| Login sukses tapi halaman kosong | Pastikan `AUTH_SECRET` terisi; redeploy clear cache |
| Tombol "Bayar (mock)" gagal | `AUTH_URL` belum sama dengan URL Netlify Anda → perbarui env + redeploy |
| Webhook demo tidak terkirim | `WEBHOOK_SINK_SECRET`/`WEBHOOK_ENC_KEY` beda antara seed & Netlify |
| Lupa URL | Dashboard Netlify → Site overview |

---

## (Opsional) Nanti: Redis Upstash

Untuk produksi yang lebih "sungguhan", rate limiter bisa dipindah ke **Upstash Redis** (gratis). Belum wajib untuk demo. Jika ingin, beri tahu saya — saya sambungkan kodenya.

---

## Setelah online — Showcase (lanjutan M8)

Setelah situs hidup, kita akan:
- Ambil **screenshot** tiap layar utama.
- Tulis **case study** portofolio (masalah → solusi → tech → hasil) untuk ditampilkan ke calon klien JDS.
- Finalisasi README dengan **link demo live** + akun demo.

<!-- redeploy trigger 2026-11-30T13:55:10.0201660+07:00 -->

<!-- verify-us-db 2026-11-30T14:19:29.8248472+07:00 -->

<!-- live-app-us 2026-11-30T14:26:29.4687479+07:00 -->
