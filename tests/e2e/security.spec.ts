import { test, expect } from "@playwright/test";

test.describe("Security headers & access control", () => {
  test("responses carry a nonce-based CSP and hardening headers", async ({ request }) => {
    const res = await request.get("/login");
    const h = res.headers();
    expect(h["content-security-policy"]).toMatch(/default-src 'self'/);
    expect(h["content-security-policy"]).toMatch(/nonce-/);
    expect(h["content-security-policy"]).toMatch(/frame-ancestors 'none'/);
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  test("each request gets a fresh CSP nonce", async ({ request }) => {
    const a = await request.get("/login");
    const b = await request.get("/login");
    const nonceA = /nonce-([^']+)'/.exec(a.headers()["content-security-policy"])?.[1];
    const nonceB = /nonce-([^']+)'/.exec(b.headers()["content-security-policy"])?.[1];
    expect(nonceA).toBeTruthy();
    expect(nonceA).not.toBe(nonceB);
  });

  test("protected app routes redirect anonymous users to login", async ({ request }) => {
    for (const path of ["/app", "/app/patients", "/app/billing", "/app/developer"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect([302, 307], `${path} should redirect`).toContain(res.status());
      expect(res.headers()["location"]).toContain("/login");
    }
  });

  test("unknown clinic slug returns 404", async ({ request }) => {
    const res = await request.get("/book/this-clinic-does-not-exist");
    expect(res.status()).toBe(404);
  });
});
