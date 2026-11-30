// @vitest-environment node
import { describe, expect, it } from "vitest";
import { signMockPayload, verifyMockSignature } from "@/lib/services/webhook";

describe("mock webhook HMAC", () => {
  const secret = "whsec_test";
  const body = JSON.stringify({ type: "payment.succeeded", data: { invoiceId: "x" } });

  it("verifies a matching signature", async () => {
    const sig = await signMockPayload(secret, body);
    expect(await verifyMockSignature(secret, body, sig)).toBe(true);
  });

  it("rejects a wrong secret", async () => {
    const sig = await signMockPayload(secret, body);
    expect(await verifyMockSignature("other", body, sig)).toBe(false);
  });

  it("rejects a tampered body", async () => {
    const sig = await signMockPayload(secret, body);
    expect(await verifyMockSignature(secret, body + " ", sig)).toBe(false);
  });

  it("rejects a missing signature", async () => {
    expect(await verifyMockSignature(secret, body, null)).toBe(false);
  });
});
