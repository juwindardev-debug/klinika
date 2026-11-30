import { verifyMockSignature } from "@/lib/services/webhook";
import { applyPaymentSucceeded, type WebhookEvent } from "@/lib/services/billing";
import { ServiceError } from "@/lib/services/errors";

/**
 * Mock payment-provider webhook.
 * Verifies the HMAC-SHA256 signature over the raw body before trusting it.
 */
export async function POST(req: Request) {
  const secret = process.env.WEBHOOK_SECRET ?? "";
  const raw = await req.text();
  const signature = req.headers.get("x-mock-signature");

  const valid = await verifyMockSignature(secret, raw, signature);
  if (!valid) {
    return Response.json({ error: "invalid_signature" }, { status: 401 });
  }

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw) as WebhookEvent;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  try {
    await applyPaymentSucceeded(event);
    return Response.json({ received: true });
  } catch (err) {
    if (err instanceof ServiceError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}
