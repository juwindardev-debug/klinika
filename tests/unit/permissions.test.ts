import { describe, expect, it } from "vitest";
import {
  can,
  isStaffRole,
  permissionsFor,
  type Role,
} from "@/lib/auth/permissions";

describe("RBAC permissions", () => {
  it("owner can manage org & billing, others cannot", () => {
    expect(can("owner", "org:manage")).toBe(true);
    expect(can("admin", "org:manage")).toBe(false);
    expect(can("doctor", "billing:manage")).toBe(false);
  });

  it("admin can manage staff & patients but not billing", () => {
    expect(can("admin", "staff:manage")).toBe(true);
    expect(can("admin", "patient:manage")).toBe(true);
    expect(can("admin", "billing:manage")).toBe(false);
  });

  it("doctor can manage appointments and notes but not staff", () => {
    expect(can("doctor", "appointment:manage")).toBe(true);
    expect(can("doctor", "note:manage")).toBe(true);
    expect(can("doctor", "staff:manage")).toBe(false);
  });

  it("receptionist can manage appointments & patients but not notes", () => {
    expect(can("receptionist", "appointment:manage")).toBe(true);
    expect(can("receptionist", "patient:manage")).toBe(true);
    expect(can("receptionist", "note:manage")).toBe(false);
  });

  it("patient only has self-booking", () => {
    expect(can("patient", "booking:self")).toBe(true);
    expect(can("patient", "appointment:read")).toBe(false);
  });

  it("null/undefined role has no permissions", () => {
    expect(can(null, "appointment:read")).toBe(false);
    expect(can(undefined, "booking:self")).toBe(false);
  });

  it("isStaffRole excludes patients", () => {
    const staff: Role[] = ["owner", "admin", "doctor", "receptionist"];
    staff.forEach((r) => expect(isStaffRole(r)).toBe(true));
    expect(isStaffRole("patient")).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });

  it("permissionsFor returns a non-empty set for every role", () => {
    (["owner", "admin", "doctor", "receptionist", "patient"] as Role[]).forEach((r) => {
      expect(permissionsFor(r).length).toBeGreaterThan(0);
    });
  });
});
