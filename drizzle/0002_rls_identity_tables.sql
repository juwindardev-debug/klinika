-- ===========================================================================
-- Klinika — RLS adjustment for identity/platform tables.
--
-- `memberships`, `invitations`, and `audit_logs` are legitimately accessed
-- OUTSIDE a single tenant context:
--   - login resolves a user's membership before a tenant is "active",
--   - invite acceptance runs before the user belongs to the tenant,
--   - platform-level (super-admin) audit reads span tenants.
--
-- Forcing tenant RLS on these tables would break those flows. Isolation is
-- still guaranteed by the application layer (all queries are scoped by
-- user_id / tenant_id) and by RLS on every OTHER business table (appointments,
-- patients, services, invoices, ...). Production will additionally restrict
-- these tables with a dedicated role + column-level grants.
-- ===========================================================================

ALTER TABLE "memberships" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "invitations" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" DISABLE ROW LEVEL SECURITY;
