import { z } from "zod";
import { auth } from "@/lib/auth";
import { isStaffRole, can, type Role } from "@/lib/auth/permissions";
import { getAvailableSlots } from "@/lib/services/appointments";

const querySchema = z.object({
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user || !isStaffRole(session.user.role as Role)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!can(session.user.role as Role, "appointment:read")) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  if (!session.user.tenantId) {
    return Response.json({ error: "no_tenant" }, { status: 400 });
  }

  const url = new URL(req.url);
  const parsed = querySchema.safeParse({
    doctorId: url.searchParams.get("doctorId"),
    serviceId: url.searchParams.get("serviceId"),
    date: url.searchParams.get("date"),
  });
  if (!parsed.success) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  try {
    const slots = await getAvailableSlots(session.user.tenantId, parsed.data);
    return Response.json({ slots });
  } catch {
    return Response.json({ error: "server_error", slots: [] }, { status: 200 });
  }
}
