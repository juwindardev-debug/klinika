# Klinika — Database Design (PostgreSQL + Drizzle)

> **Status:** DRAFT untuk review. DDL final ditulis saat implementasi migrasi.

---

## 1. Prinsip

- Semua tabel bisnis punya `tenant_id UUID` (FK ke `tenants`) + index komposit `(tenant_id, ...)`.
- Gunakan `UUID v4` (atau `gen_random_uuid()`) untuk PK.
- Timestamp `created_at`, `updated_at` (timestamptz default now()).
- Soft delete via `deleted_at` untuk entitas yang perlu retensi.
- RLS aktif pada tabel bisnis; policy berbasis `app.current_tenant`.
- Enum via Postgres `enum` atau `text + CHECK`.

---

## 2. ERD (ringkas, teks)

```
tenants 1─┬─N users(tenants) via memberships N:M
          ├─N services
          ├─N doctor_schedules ─N doctors(users)
          ├─N patients ─┬─N appointments ─┬─N medical_notes
          │             └─────────────────┘
          ├─N appointments (patient, doctor, service)
          ├─1 subscriptions ─1 plans
          ├─N invoices ─N payments
          ├─N audit_logs
          ├─N notification_jobs
          └─N api_keys, webhook_endpoints, webhook_deliveries
users 1─N sessions, 1─N memberships
```

---

## 3. Tabel & Kolom

### 3.1 `tenants`
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| name | text | nama klinik |
| slug | text UNIQUE | untuk `/book/[slug]` |
| timezone | text | default 'Asia/Jakarta' |
| locale | text | 'id' / 'en' |
| status | text | active/suspended |
| created_at, updated_at | timestamptz | |

### 3.2 `users`
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| email | citext UNIQUE | |
| password_hash | text | Argon2id |
| name | text | |
| email_verified_at | timestamptz null | |
| locale | text | preferensi bahasa |
| created_at, updated_at | timestamptz | |

### 3.3 `memberships` (user↔tenant + role)
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| tenant_id | uuid FK→tenants | |
| user_id | uuid FK→users | |
| role | enum(owner,admin,doctor,receptionist,patient) | |
| status | text | invited/active/disabled |
| invited_by | uuid null | |
| created_at, updated_at | timestamptz | |
| | | UNIQUE(tenant_id, user_id) |

### 3.4 `invitations`
| id, tenant_id, email, role, token_hash, expires_at, accepted_at, created_at |

### 3.5 `sessions` (Auth.js)
| id, user_id, session_token_hash, tenant_id(active), expires_at, created_at, ip, user_agent |

### 3.6 `services`
| Kolom | Tipe |
|---|---|
| id, tenant_id | uuid |
| name | text |
| duration_min | int |
| price_cents | int |
| is_active | bool |
| created_at, updated_at | timestamptz |

### 3.7 `doctor_schedules`
| id, tenant_id, doctor_id(user), weekday(int 0-6), start_time(time), end_time(time), slot_minutes(int), is_active(bool) |

### 3.8 `doctor_days_off`
| id, tenant_id, doctor_id, date(date), reason(text null) |

### 3.9 `patients`
| Kolom | Tipe |
|---|---|
| id, tenant_id | uuid |
| full_name | text |
| phone | text |
| email | text null |
| dob | date null |
| notes | text null |
| created_at, updated_at, deleted_at | |

### 3.10 `appointments`
| Kolom | Tipe | Catatan |
|---|---|---|
| id, tenant_id | uuid | |
| patient_id | uuid FK→patients | |
| doctor_id | uuid FK→users | |
| service_id | uuid FK→services | |
| start_at, end_at | timestamptz | end = start + duration |
| status | enum(booked,confirmed,arrived,in_progress,completed,cancelled,no_show) | |
| source | text | public/staff |
| cancel_reason | text null | |
| created_by | uuid null | |
| created_at, updated_at | timestamptz | |
| | | index (tenant_id, doctor_id, start_at); exclusion untuk anti-overlap |

**Anti-overlap:** gunakan `EXCLUDE USING gist (doctor_id WITH =, tstzrange(start_at,end_at) WITH &&)` (butuh `btree_gist`) — mencegah double booking di level DB.

### 3.11 `medical_notes`
| id, tenant_id, appointment_id, patient_id, author_id, content(text, dienkripsi opsional), created_at, updated_at |

### 3.12 `plans`
| id, code(free/pro/clinic), name, price_cents, max_staff, max_appointments_month, features(jsonb) |

### 3.13 `subscriptions`
| id, tenant_id UNIQUE, plan_id, status(enum trialing/active/past_due/canceled), current_period_start, current_period_end, trial_ends_at, created_at, updated_at |

### 3.14 `invoices`
| id, tenant_id, subscription_id, number UNIQUE, amount_cents, status(open/paid/void), period_start, period_end, issued_at, paid_at, created_at |

### 3.15 `payments`
| id, tenant_id, invoice_id, provider(mock), provider_ref, amount_cents, status, paid_at, raw_payload(jsonb), created_at |

### 3.16 `notification_jobs`
| id, tenant_id, appointment_id, type(reminder_h1/etc), channel(inapp/email), status(pending/sent/failed), scheduled_at, sent_at, attempts, last_error, created_at |
| | | UNIQUE(type, appointment_id) → idempotensi cron |

### 3.17 `notifications` (in-app bell)
| id, tenant_id, user_id, title, body, read_at, created_at |

### 3.18 `audit_logs`
| id, tenant_id, actor_id, action(text), entity_type, entity_id, metadata(jsonb), ip, created_at |

### 3.19 `api_keys`
| id, tenant_id, name, key_hash, prefix, scopes(jsonb), last_used_at, revoked_at, created_at |

### 3.20 `webhook_endpoints`
| id, tenant_id, url, secret_hash, events(jsonb), is_active, created_at |

### 3.21 `webhook_deliveries`
| id, tenant_id, endpoint_id, event, payload(jsonb), status(pending/success/failed), response_code, attempts, next_retry_at, created_at |

### 3.22 `jobs` (generic background)
| id, type, payload(jsonb), run_at, status, attempts, last_error, created_at |

---

## 4. Contoh DDL (inti, untuk ilustrasi)

```sql
create extension if not exists pgcrypto;
create extension if not exists btree_gist;
create extension if not exists citext;

create type member_role as enum ('owner','admin','doctor','receptionist','patient');
create type appt_status as enum ('booked','confirmed','arrived','in_progress','completed','cancelled','no_show');

create table tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug citext unique not null,
  timezone text not null default 'Asia/Jakarta',
  locale text not null default 'id',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  email citext unique not null,
  password_hash text not null,
  name text not null,
  email_verified_at timestamptz,
  locale text not null default 'id',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role member_role not null,
  status text not null default 'active',
  invited_by uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  patient_id uuid not null references patients(id),
  doctor_id uuid not null references users(id),
  service_id uuid not null references services(id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  status appt_status not null default 'booked',
  source text not null default 'staff',
  cancel_reason text,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint no_overlap exclude using gist (
    doctor_id with =, tstzrange(start_at, end_at) with &&
  )
);
create index on appointments (tenant_id, doctor_id, start_at);
```

### RLS (contoh)
```sql
alter table appointments enable row level security;
create policy tenant_isolation on appointments
  using (tenant_id = current_setting('app.current_tenant', true)::uuid)
  with check (tenant_id = current_setting('app.current_tenant', true)::uuid);
-- ulangi untuk tabel bisnis lain
```

> Catatan: set `app.current_tenant` per request/transaksi dari session context (server-side). Super-admin memakai role DB khusus / bypass terkontrol.

---

## 5. Index & Performa

- Komposit `(tenant_id, <kolom filter/sort>)` pada tabel besar (appointments, patients, audit_logs, invoices).
- `appointments (tenant_id, doctor_id, start_at)` untuk kalender.
- `notification_jobs (status, scheduled_at)` untuk worker cron.
- `audit_logs (tenant_id, created_at desc)`.
- Pertimbangkan partitioning `audit_logs`/`webhook_deliveries` bila volume besar (fase lanjut).

---

## 6. Seed Data (demo realistis)

- 2–3 tenant contoh (mis. "Klinik Sehat Bersama", "DentalCare Plus").
- Tiap tenant: 1 owner, 1 admin, 2–3 dokter, 2 resepsionis, ~30 pasien, ~8 layanan, jam praktik, ~150 appointment tersebar 30 hari, invoice & status beragam, audit & notifikasi.
- Semua **fiktif**; tidak ada data pribadi nyata. Skrip seed di `scripts/seed.ts`.
