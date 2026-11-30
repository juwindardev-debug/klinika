// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  signWebhookPayload,
  verifyWebhookPayload,
  encryptSecret,
  decryptSecret,
} from "@/lib/services/webhook";

describe("outgoing webhook signing (Stripe-style)", () => {
  const secret = "whsec_test123";
  const body = JSON.stringify({ event: "appointment.created", data: { id: "1" } });

  it("verifies a freshly signed payload", async () => {
    const ts = Math.floor(Date.now() / 1000);
    const header = await signWebhookPayload(secret, ts, body);
    expect(await verifyWebhookPayload(secret, header, body)).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const ts = Math.floor(Date.now() / 1000);
    const header = await signWebhookPayload(secret, ts, body);
    expect(await verifyWebhookPayload(secret, header, body + "x")).toBe(false);
  });

  it("rejects a stale timestamp (replay)", async () => {
    const oldTs = Math.floor(Date.now() / 1000) - 10_000;
    const header = await signWebhookPayload(secret, oldTs, body);
    expect(await verifyWebhookPayload(secret, header, body)).toBe(false);
  });

  it("rejects a wrong secret", async () => {
    const ts = Math.floor(Date.now() / 1000);
    const header = await signWebhookPayload(secret, ts, body);
    expect(await verifyWebhookPayload("other-secret", header, body)).toBe(false);
  });
});

describe("secret encryption (AES-GCM)", () => {
  it("round-trips a secret", async () => {
    const secret = "whsec_abcdef123456";
    const enc = await encryptSecret(secret);
    expect(enc).not.toContain(secret);
    expect(await decryptSecret(enc)).toBe(secret);
  });

  it("produces different ciphertext each time (random IV)", async () => {
    const a = await encryptSecret("same");
    const b = await encryptSecret("same");
    expect(a).not.toBe(b);
  });
});
