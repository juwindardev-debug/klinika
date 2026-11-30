/**
 * API key service — tenant-scoped keys for the public REST API (/api/v1).
 *
 * Keys are shown once (raw) and stored only as a hash. Authentication is a
 * platform-level lookup (api_keys has RLS disabled, like memberships); all
 * management operations scope explicitly by tenant_id.
 */
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiKeys } from "@/lib/db/schema";
import { generateApiKey, hashApiKey } from "./webhook";
import { API_SCOPES, type ApiScope } from "@/lib/api/constants";

export { API_SCOPES };
export type { ApiScope };

export interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export async function createApiKey(
  tenantId: string,
  name: string,
  scopes: ApiScope[],
): Promise<{ raw: string; id: string }> {
  const { raw, hash, prefix } = await generateApiKey();
  const [row] = await db
    .insert(apiKeys)
    .values({ tenantId, name, keyHash: hash, prefix, scopes })
    .returning({ id: apiKeys.id });
  return { raw, id: row.id };
}

export async function listApiKeys(tenantId: string): Promise<ApiKeyRow[]> {
  return db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      prefix: apiKeys.prefix,
      scopes: apiKeys.scopes,
      lastUsedAt: apiKeys.lastUsedAt,
      revokedAt: apiKeys.revokedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.tenantId, tenantId))
    .orderBy(desc(apiKeys.createdAt));
}

export async function revokeApiKey(tenantId: string, id: string): Promise<void> {
  await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiKeys.tenantId, tenantId), eq(apiKeys.id, id)));
}

export interface ApiAuth {
  tenantId: string;
  keyId: string;
  scopes: string[];
}

/** Authenticate a raw API key. Returns null if missing/invalid/revoked. */
export async function authenticateApiKey(raw: string | null): Promise<ApiAuth | null> {
  if (!raw) return null;
  const hash = await hashApiKey(raw);
  const [row] = await db
    .select({
      id: apiKeys.id,
      tenantId: apiKeys.tenantId,
      scopes: apiKeys.scopes,
      revokedAt: apiKeys.revokedAt,
    })
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt)))
    .limit(1);
  if (!row) return null;
  // Update last-used (best-effort).
  db.update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, row.id))
    .catch(() => {});
  return { tenantId: row.tenantId, keyId: row.id, scopes: row.scopes };
}
