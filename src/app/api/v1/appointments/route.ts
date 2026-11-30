import { requireApiKey } from "@/lib/api/v1-auth";
import { listAppointmentsByDate } from "@/lib/services/appointments";
import { serializeAppointment } from "@/lib/api/v1-serializers";
import { jakartaToday } from "@/lib/utils/format";

/**
 * GET /api/v1/appointments?date=YYYY-MM-DD&doctorId= — list appointments for a
 * day (defaults to today). Scope: appointments:read
 */
export async function GET(req: Request) {
  const auth = await requireApiKey(req, "appointments:read");
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const dateParam = url.searchParams.get("date");
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : jakartaToday();
  const doctorId = url.searchParams.get("doctorId") ?? undefined;

  const appts = await listAppointmentsByDate(auth.auth.tenantId, date, { doctorId });
  return Response.json({ date, data: appts.map(serializeAppointment) });
}

export const dynamic = "force-dynamic";
