import { requireApiKey } from "@/lib/api/v1-auth";
import { getAppointment } from "@/lib/services/appointments";
import { serializeAppointment } from "@/lib/api/v1-serializers";

/** GET /api/v1/appointments/:id — fetch one appointment. Scope: appointments:read */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiKey(req, "appointments:read");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const appt = await getAppointment(auth.auth.tenantId, id);
  if (!appt) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json({ data: serializeAppointment(appt) });
}

export const dynamic = "force-dynamic";
