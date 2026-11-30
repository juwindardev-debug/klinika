/**
 * Audit log service — append-only trail of sensitive actions.
 *
 * `audit_logs` has RLS disabled (platform-level reads), so reads are scoped
 * explicitly by `tenantId` here. Writes also carry `tenantId`.
 */
import { and, desc, eq, gte, lt, ilike, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  createdAt: Date;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
}

export interface LogAuditInput {
  tenantId: string | null;
  actorId: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ip?: string | null;
}

/** Append an audit entry. Never throws (audit must not break the main flow). */
export async function logAudit(input: LogAuditInput): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      tenantId: input.tenantId,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? null,
      ip: input.ip ?? null,
    });
  } catch {
    // Best-effort: swallow so audit failures never fail the user action.
  }
}

export interface AuditFilter {
  actorId?: string;
  action?: string; // prefix match
  from?: string; // YYYY-MM-DD (Jakarta)
  to?: string; // YYYY-MM-DD (Jakarta)
  limit?: number;
}

export interface ActorOption {
  id: string;
  name: string;
}

export async function listAuditLogs(
  tenantId: string,
  filter: AuditFilter = {},
): Promise<AuditEntry[]> {
  const conds = [eq(auditLogs.tenantId, tenantId)];
  if (filter.actorId) conds.push(eq(auditLogs.actorId, filter.actorId));
  if (filter.action) conds.push(ilike(auditLogs.action, `${filter.action}%`));
  if (filter.from) conds.push(gte(auditLogs.createdAt, new Date(`${filter.from}T00:00:00+07:00`)));
  if (filter.to) conds.push(lt(auditLogs.createdAt, new Date(`${filter.to}T00:00:00+07:00`)));

  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      ip: auditLogs.ip,
      createdAt: auditLogs.createdAt,
      actorId: auditLogs.actorId,
      actorName: users.name,
      actorEmail: users.email,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorId, users.id))
    .where(and(...conds))
    .orderBy(desc(auditLogs.createdAt))
    .limit(filter.limit ?? 200);

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    entityType: r.entityType,
    entityId: r.entityId,
    metadata: (r.metadata as Record<string, unknown> | null) ?? null,
    ip: r.ip,
    createdAt: r.createdAt,
    actorId: r.actorId,
    actorName: r.actorName ?? null,
    actorEmail: r.actorEmail ?? null,
  }));
}

/** Distinct actors that appear in this tenant's audit log (for the filter). */
export async function listAuditActors(tenantId: string): Promise<ActorOption[]> {
  const rows = await db
    .selectDistinct({ id: auditLogs.actorId })
    .from(auditLogs)
    .where(and(eq(auditLogs.tenantId, tenantId), sql`${auditLogs.actorId} IS NOT NULL`));
  const ids = rows.map((r) => r.id).filter((x): x is string => !!x);
  if (ids.length === 0) return [];
  const staff = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, ids));
  return staff;
}
