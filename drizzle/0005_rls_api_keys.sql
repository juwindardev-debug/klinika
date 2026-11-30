-- ===========================================================================
-- Klinika — RLS adjustment: api_keys.
--
-- API-key authentication is a platform-level lookup that runs BEFORE any tenant
-- context exists (the key itself resolves the tenant). Forcing tenant RLS would
-- make the lookup return zero rows. The app scopes all api_keys reads/writes by
-- tenant_id explicitly; production will further restrict via a dedicated role.
-- (Same rationale as memberships / invitations / audit_logs — see 0002.)
-- ===========================================================================

ALTER TABLE "api_keys" DISABLE ROW LEVEL SECURITY;
