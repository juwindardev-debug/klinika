import { requireApiKey } from "@/lib/api/v1-auth";
import { listServices } from "@/lib/services/catalog";
import { serializeService } from "@/lib/api/v1-serializers";

/** GET /api/v1/services — list clinic services. Scope: services:read */
export async function GET(req: Request) {
  const auth = await requireApiKey(req, "services:read");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const activeOnly = url.searchParams.get("active") === "true";
  const services = await listServices(auth.auth.tenantId, { activeOnly });
  return Response.json({ data: services.map(serializeService) });
}
