import { z } from "zod";
import { getAvailableSlots } from "@/lib/services/appointments";
import { resolvePublicTenant } from "@/lib/services/public-booking";
import { rateLimit, clientIp } from "@/lib/utils/rate-limit";

const querySchema = z.object({
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // Public endpoint → rate limit per IP (30 requests / minute).
  const rl = rateLimit(`pub-slots:${clientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return Response.json({ error: "rate_limited", slots: [] }, { status: 429 });
  }

  const tenant = await resolvePublicTenant(slug);
  if (!tenant) {
    return Response.json({ error: "clinic_not_found", slots: [] }, { status: 404 });
  }

  const url = new URL(req.url);
  const parsed = querySchema.safeParse({
    doctorId: url.searchParams.get("doctorId"),
    serviceId: url.searchParams.get("serviceId"),
    date: url.searchParams.get("date"),
  });
  if (!parsed.success) {
    return Response.json({ error: "bad_request", slots: [] }, { status: 400 });
  }

  try {
    const slots = await getAvailableSlots(tenant.id, parsed.data);
    return Response.json({ slots });
  } catch {
    return Response.json({ slots: [] }, { status: 200 });
  }
}
