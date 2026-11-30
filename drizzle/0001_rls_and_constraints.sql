-- ===========================================================================
-- Klinika — Custom migration: extensions, business constraints, Row-Level Security
-- Applied after the generated DDL (0000).
-- ===========================================================================

-- Needed for EXCLUDE USING gist combining equality (uuid) with range overlap.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- Business constraint: no double-booking per doctor.
-- Two appointments for the same doctor may not overlap in time, EXCEPT when an
-- appointment is cancelled or marked no-show (those release the slot).
-- ---------------------------------------------------------------------------
ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_no_overlap"
  EXCLUDE USING gist (
    "doctor_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  )
  WHERE ("status" NOT IN ('cancelled', 'no_show'));

-- ---------------------------------------------------------------------------
-- Row-Level Security (defense-in-depth tenant isolation).
-- The application layer scopes every query by tenant_id; RLS is a second wall.
-- The app connects with a NON-owner role in production so these policies are
-- enforced (table owners bypass RLS unless FORCE is set). The per-request
-- tenant context is provided via: SELECT set_config('app.current_tenant', $1, true)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  tenant_tables text[] := ARRAY[
    'memberships', 'invitations', 'services', 'doctor_schedules',
    'doctor_days_off', 'patients', 'appointments', 'medical_notes',
    'subscriptions', 'invoices', 'payments', 'notification_jobs',
    'notifications', 'api_keys', 'webhook_endpoints', 'webhook_deliveries',
    'audit_logs'
  ];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I;', t);
    EXECUTE format($f$
      CREATE POLICY tenant_isolation ON %I
        USING (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid)
        WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant', true), '')::uuid);
    $f$, t);
  END LOOP;
END $$;
