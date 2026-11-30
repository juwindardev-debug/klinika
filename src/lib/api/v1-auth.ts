/**
 * Helper for /api/v1 route handlers: extract + verify the API key, enforce the
 * required scope, and rate-limit per key.
 */
import { authenticateApiKey, type ApiAuth } from "@/lib/services/api-keys";
import { rateLimit } from "@/lib/utils/rate-limit";

export type V1AuthResult =
  | { ok: true; auth: ApiAuth }
  | { ok: false; response: Response };

function extractKey(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  return req.headers.get("x-api-key");
}

export async function requireApiKey(
  req: Request,
  requiredScope: string,
  limitPerMin = 120,
): Promise<V1AuthResult> {
  const auth = await authenticateApiKey(extractKey(req));
  if (!auth) {
    return {
      ok: false,
      response: Response.json({ error: "unauthorized", message: "API key tidak valid." }, { status: 401 }),
    };
  }
  if (!auth.scopes.includes(requiredScope)) {
    return {
      ok: false,
      response: Response.json(
        { error: "forbidden", message: `Scope '${requiredScope}' diperlukan.` },
        { status: 403 },
      ),
    };
  }
  const rl = rateLimit(`v1:${auth.keyId}`, limitPerMin, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      response: Response.json({ error: "rate_limited" }, { status: 429 }),
    };
  }
  return { ok: true, auth };
}
