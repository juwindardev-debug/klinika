import { describe, expect, it } from "vitest";
import {
  appointmentQuotaExceeded,
  remaining,
  staffQuotaExceeded,
  usageRatio,
} from "@/lib/domain/quota";

const limits = { maxStaff: 3, maxAppointmentsMonth: 50 };

describe("quota helpers", () => {
  it("staff quota is exceeded at/after the limit", () => {
    expect(staffQuotaExceeded(2, limits)).toBe(false);
    expect(staffQuotaExceeded(3, limits)).toBe(true);
    expect(staffQuotaExceeded(5, limits)).toBe(true);
  });

  it("appointment quota is exceeded at/after the limit", () => {
    expect(appointmentQuotaExceeded(49, limits)).toBe(false);
    expect(appointmentQuotaExceeded(50, limits)).toBe(true);
  });

  it("remaining never goes negative", () => {
    expect(remaining(2, 3)).toBe(1);
    expect(remaining(5, 3)).toBe(0);
  });

  it("usageRatio is capped at 1", () => {
    expect(usageRatio(0, 10)).toBe(0);
    expect(usageRatio(5, 10)).toBe(0.5);
    expect(usageRatio(20, 10)).toBe(1);
  });
});
