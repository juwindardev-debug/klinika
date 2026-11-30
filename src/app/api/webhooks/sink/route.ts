/**
 * Demo webhook RECEIVER (sink). This stands in for a client's server so the
 * portfolio can demonstrate a full outgoing-webhook round-trip. It verifies the
 * `x-klinika-signature` against WEBHOOK_SINK_SECRET and logs the event.
 *
 * In real usage, the client points their endpoint URL at their own server.
 */
import { verifyWebhookPayload } from "@/lib/services/webhook";

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-klinika-signature");
  const secret = process.env.WEBHOOK_SINK_SECRET ?? "";

  const valid = await verifyWebhookPayload(secret, signature, raw);
  if (!valid) {
    return Response.json({ error: "invalid_signature" }, { status: 401 });
  }
  const event = req.headers.get("x-klinika-event") ?? "unknown";
  // Acknowledge; a real receiver would process the event here.
  return Response.json({ received: true, event });
}
