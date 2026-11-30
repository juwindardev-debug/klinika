/**
 * Tenant-scoped database access.
 *
 * Wraps work in a transaction and sets the Postgres session variable that the
 * RLS policies use: `app.current_tenant`. Uses `SET LOCAL` so the setting is
 * scoped to the transaction and automatically cleared at commit/rollback.
 *
 * Every business-data query (appointments, patients, services, ...) MUST go
 * through `withTenant` so that:
 *   1. Row-Level Security permits the correct tenant's rows, and
 *   2. queries are explicitly filtered by tenant at the app layer.
 */
import { sql } from "drizzle-orm";
import { db } from "./index";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function withTenant<T>(
  tenantId: string,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.current_tenant', ${tenantId}, true)`,
    );
    return fn(tx);
  });
}
