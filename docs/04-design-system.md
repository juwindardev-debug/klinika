# Klinika — Design System & UI/UX Direction

> **Status:** DRAFT untuk review. Implementasi token & komponen saat coding.

---

## 1. Arah Visual (Original, bukan tiruan)

**Konsep:** "Calm clinical clarity" — bersih, tepercaya, tenang (kesehatan), tetapi modern & produktif (SaaS). Bukan klinis-kaku; bukan juga startup-funky. Fokus pada **keterbacaan, ruang lega, dan efisiensi kerja front-desk**.

**Kata kunci:** trustworthy · calm · precise · humane · efficient.

**Pembeda identitas Klinika:**
- Warna **teal-ink** (bukan biru medis generik) sebagai brand utama + aksen **coral hangat** untuk CTA penting (hangat & manusiawi).
- Sudut membulat sedang (radius 12–16px), bayangan lembut, garis tipis.
- Tipografi humanis-geometris yang ramah namun tajam.
- Pola "pulse" halus pada status appointment (idle→aktif) sebagai motif khas.

---

## 2. Color System (design tokens)

> Format OKLCH untuk konsistensi terang/gelap. Nilai indikatif; final di `tokens.css`.

### Brand
| Token | Light | Dark | Pemakaian |
|---|---|---|---|
| `--brand` | oklch(0.52 0.09 190) teal-ink | oklch(0.72 0.10 190) | Primary actions, brand |
| `--brand-foreground` | white | oklch(0.18 0.02 190) | Teks di atas brand |
| `--accent` | oklch(0.68 0.15 35) coral | oklch(0.74 0.14 35) | CTA penting, highlight |
| `--accent-foreground` | white | oklch(0.18 0.02 35) | |

### Neutral / Surface
| Token | Light | Dark |
|---|---|---|
| `--background` | oklch(0.99 0.003 190) | oklch(0.17 0.01 190) |
| `--surface` | oklch(0.97 0.005 190) | oklch(0.21 0.012 190) |
| `--border` | oklch(0.90 0.008 190) | oklch(0.30 0.012 190) |
| `--muted-foreground` | oklch(0.50 0.01 190) | oklch(0.70 0.01 190) |
| `--foreground` | oklch(0.22 0.015 190) | oklch(0.95 0.005 190) |

### Semantic (status)
| Token | Warna | Status appointment |
|---|---|---|
| `--success` | green oklch(0.62 0.14 150) | completed |
| `--info` | blue oklch(0.62 0.12 240) | confirmed/in_progress |
| `--warning` | amber oklch(0.75 0.14 80) | arrived / past_due |
| `--danger` | red oklch(0.60 0.18 25) | cancelled / no_show |

> Kontras minimum AA (4.5:1 teks normal, 3:1 besar) diverifikasi untuk tiap pasangan token.

---

## 3. Typography

- **Display/Heading:** *"Bricolage Grotesque"* atau *"General Sans"* (humanis-geometris, ramah, modern).
- **Body/UI:** *"Inter"* (netral, sangat terbaca, mendukung angka tabular untuk data).
- **Mono:** *"JetBrains Mono"* (kode/ID/angka teknis).
- Skala (rem): 0.75 / 0.875 / 1 / 1.125 / 1.25 / 1.5 / 1.875 / 2.25 / 3.
- Weight: 400 body, 500 medium, 600 semibold heading, 700 display.
- Line-height: 1.5 body, 1.2 heading. Gunakan `font-variant-numeric: tabular-nums` di tabel/KPI.

---

## 4. Spacing, Radius, Elevation

- **Spacing scale (4px base):** 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- **Radius:** sm 8, md 12, lg 16, pill 999.
- **Elevation:** 
  - e0: none (flat card border)
  - e1: `0 1px 2px rgba(0,0,0,.05)`
  - e2: `0 4px 12px rgba(0,0,0,.08)`
  - e3 (modal/popover): `0 12px 32px rgba(0,0,0,.12)`

---

## 5. Komponen Inti (shadcn/ui dikustom)

Button (primary/secondary/ghost/danger, size sm/md/lg, loading state), Input, Select, Textarea, Checkbox, Radio, Switch, Badge (status), Avatar, Card, Table (sortable, sticky header, pagination), Dialog/Sheet, Dropdown, Tooltip, Toast, Tabs, Calendar/DatePicker, Command palette (⌘K), EmptyState, Skeleton, Pagination, Breadcrumb, Stat/KPI card, ChartCard, Stepper (booking), Alert/Banner.

**Status badge appointment** — warna semantik + label ID/EN:
`booked` (netral) · `confirmed` (info) · `arrived` (warning) · `in_progress` (info, animated pulse) · `completed` (success) · `cancelled` (danger) · `no_show` (danger outline).

---

## 6. Pola Layout

### App shell (tenant)
- **Sidebar kiri** (collapsible): Dashboard, Appointments, Patients, Services, Staff, Schedules, Billing, Audit, Settings.
- **Topbar:** tenant switcher (jika multi-org), search, notifikasi (bell), language switch (ID/EN), avatar menu.
- **Content:** max-width 1280, grid 12 kolom, padding 24–32.

### Dashboard
- Baris KPI (4 Stat cards): Appointment hari ini, No-show rate, Revenue (bulan), Pasien baru.
- Baris grafik: Appointment per hari (line/bar), Distribusi status (donut), Revenue tren (area).
- Panel: Antrean hari ini (list) + aktivitas terbaru.

### Halaman Appointment
- Toggle: Kalender (minggu/hari) ↔ Daftar.
- Panel detail (Sheet) saat klik slot: info pasien, layanan, ubah status, reschedule/cancel.
- Drag-and-drop (opsional, fase lanjut) untuk reschedule.

### Booking publik
- Stepper 3 langkah: Layanan → Dokter & Slot → Data & Konfirmasi. Mobile-first.

---

## 7. Motion & Micro-interactions

- Durasi 150–250ms, easing `cubic-bezier(0.2, 0, 0, 1)`.
- Transisi halaman halus (fade+slide 8px).
- Hover state jelas pada baris tabel & kartu.
- "Pulse" halus pada status `in_progress`.
- Toast untuk sukses/gagal aksi.
- **Hormati `prefers-reduced-motion`.**

---

## 8. Responsive Behavior

| Breakpoint | Perilaku |
|---|---|
| ≥1280 desktop | Sidebar penuh, grid 12 kolom, tabel lebar |
| 768–1279 tablet | Sidebar collapse ke ikon, grid 8, tabel scroll horizontal |
| ≤767 mobile | Sidebar → drawer, KPI stack, kalender harian, form full-width, bottom-sheet untuk aksi |

---

## 9. Accessibility (WCAG 2.2 AA)

- Kontras AA terverifikasi; fokus ring jelas (`:focus-visible`).
- Semua kontrol berlabel; error form terhubung `aria-describedby`.
- Navigasi keyboard penuh; skip-link; urutan fokus logis.
- ARIA untuk dialog/tab/table; live region untuk toast.
- Target sentuh ≥ 44px di mobile.
- Tidak mengandalkan warna saja (ikon + teks untuk status).

---

## 10. Wireframe (low-fi, teks)

**Dashboard**
```
┌─Sidebar─┬───────────────Topbar (search · 🔔 · ID/EN · avatar)──────────┐
│Dashboard│  H1: Overview
│Appts    │  [KPI][KPI][KPI][KPI]
│Patients │  [ Appointment trend (line) ]   [ Status donut ]
│Services │  [ Revenue (area)          ]    [ Today queue (list) ]
│...      │
└─────────┴──────────────────────────────────────────────────────────────┘
```

**Booking publik (mobile)**
```
[Logo Klinik]
Step 1/3  Pilih Layanan
( ) Konsultasi Umum 30m  Rp150k
( ) Scaling Gigi    45m  Rp300k
[Lanjut →]
```

**Appointment detail (Sheet)**
```
Pasien: Budi S.   Layanan: Konsultasi
Waktu: 10:00–10:30  Status: [arrived]
[Check-in] [Mulai] [Selesai] [Reschedule] [Cancel]
Catatan: ...
```

---

## 11. i18n (Bilingual)

- Library: **next-intl**; pesan di `i18n/messages/id.json` & `en.json`.
- Default `id`; switch persisten (cookie + user pref).
- Format tanggal/uang per locale (`Intl`).
- Tidak ada string hardcoded; semua via `t('key')`.
- Nada bahasa: ID formal-sopan; EN professional-clear.

---

## 12. Aset & Branding

- Logo: wordmark "Klinika" + mark pulse/plus halus (SVG orisinal).
- Ilustrasi: minimal, garis teal + aksen coral (opsional, hindari stock generik).
- Ikon: **Lucide** (konsisten, open-source).
- Favicon & OG image dibuat orisinal.
