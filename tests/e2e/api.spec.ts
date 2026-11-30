import { test, expect } from "@playwright/test";

test.describe("Public REST API auth", () => {
  test("GET /api/v1/services without a key returns 401", async ({ request }) => {
    const res = await request.get("/api/v1/services");
    expect(res.status()).toBe(401);
  });

  test("GET /api/v1/services with a bad key returns 401", async ({ request }) => {
    const res = await request.get("/api/v1/services", {
      headers: { authorization: "Bearer klk_live_invalid" },
    });
    expect(res.status()).toBe(401);
  });

  test("cron endpoint without auth returns 401", async ({ request }) => {
    const res = await request.post("/api/cron/reminders");
    expect(res.status()).toBe(401);
  });
});
