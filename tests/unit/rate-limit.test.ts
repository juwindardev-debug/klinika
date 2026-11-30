import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, __resetRateLimit } from "@/lib/utils/rate-limit";

describe("rateLimit (fixed window)", () => {
  beforeEach(() => __resetRateLimit());

  it("allows up to the limit then blocks", () => {
    const key = "ip-1";
    for (let i = 0; i < 3; i++) {
      expect(rateLimit(key, 3, 60_000).allowed).toBe(true);
    }
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("tracks keys independently", () => {
    expect(rateLimit("a", 1, 60_000).allowed).toBe(true);
    expect(rateLimit("a", 1, 60_000).allowed).toBe(false);
    expect(rateLimit("b", 1, 60_000).allowed).toBe(true);
  });

  it("reports decreasing remaining", () => {
    expect(rateLimit("x", 5, 60_000).remaining).toBe(4);
    expect(rateLimit("x", 5, 60_000).remaining).toBe(3);
  });

  it("resets after the window elapses", async () => {
    expect(rateLimit("w", 1, 20).allowed).toBe(true);
    expect(rateLimit("w", 1, 20).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(rateLimit("w", 1, 20).allowed).toBe(true);
  });
});
