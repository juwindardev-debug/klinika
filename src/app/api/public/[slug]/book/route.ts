import { publicBookingSchema } from "@/lib/validators/public";
import { createPublicBooking } from "@/lib/services/public-booking";
import { ServiceError } from "@/lib/services/errors";
import { rateLimit, clientIp } from "@/lib/utils/rate-limit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // Strict rate limit for booking creation (10 / 10 min per IP).
  const rl = rateLimit(`pub-book:${clientIp(req)}`, 10, 10 * 60_000);
  if (!rl.allowed) {
    return Response.json({ error: "Terlalu banyak percobaan. Coba lagi nanti." }, { status: 429 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "Body tidak valid." }, { status: 400 });
  }

  const parsed = publicBookingSchema.safeParse({ ...(json as object), slug });
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
      { status: 400 },
    );
  }

  try {
    const result = await createPublicBooking(parsed.data);
    return Response.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      const status = err.code === "CLINIC_NOT_FOUND" ? 404 : err.code === "SLOT_TAKEN" ? 409 : 400;
      return Response.json({ error: err.message, code: err.code }, { status });
    }
    return Response.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
