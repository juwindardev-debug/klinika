import { describe, expect, it } from "vitest";
import {
  serviceSchema,
  patientSchema,
  scheduleSchema,
  appointmentCreateSchema,
} from "@/lib/validators/operations";

const UUID = "11111111-1111-4111-8111-111111111111";

describe("serviceSchema", () => {
  it("accepts valid input and coerces numbers", () => {
    const r = serviceSchema.safeParse({ name: "Konsultasi", durationMin: "30", priceCents: "15000000" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.durationMin).toBe(30);
  });
  it("rejects negative price", () => {
    const r = serviceSchema.safeParse({ name: "X", durationMin: 30, priceCents: -1 });
    expect(r.success).toBe(false);
  });
  it("rejects empty name", () => {
    const r = serviceSchema.safeParse({ name: "  ", durationMin: 30, priceCents: 0 });
    expect(r.success).toBe(false);
  });
});

describe("patientSchema", () => {
  it("accepts minimal patient", () => {
    const r = patientSchema.safeParse({ fullName: "Budi Santoso" });
    expect(r.success).toBe(true);
  });
  it("rejects bad email", () => {
    const r = patientSchema.safeParse({ fullName: "Budi", email: "not-an-email" });
    expect(r.success).toBe(false);
  });
  it("accepts empty optional email string", () => {
    const r = patientSchema.safeParse({ fullName: "Budi", email: "" });
    expect(r.success).toBe(true);
  });
});

describe("scheduleSchema", () => {
  it("accepts valid window", () => {
    const r = scheduleSchema.safeParse({
      doctorId: UUID,
      weekday: 1,
      startTime: "09:00",
      endTime: "17:00",
      slotMinutes: 30,
    });
    expect(r.success).toBe(true);
  });
  it("rejects end <= start", () => {
    const r = scheduleSchema.safeParse({
      doctorId: UUID,
      weekday: 1,
      startTime: "17:00",
      endTime: "09:00",
      slotMinutes: 30,
    });
    expect(r.success).toBe(false);
  });
  it("rejects bad time format", () => {
    const r = scheduleSchema.safeParse({
      doctorId: UUID,
      weekday: 1,
      startTime: "9:00",
      endTime: "17:00",
    });
    expect(r.success).toBe(false);
  });
});

describe("appointmentCreateSchema", () => {
  it("accepts valid appointment", () => {
    const r = appointmentCreateSchema.safeParse({
      patientId: UUID,
      doctorId: UUID,
      serviceId: UUID,
      date: "2026-01-15",
      time: "09:30",
    });
    expect(r.success).toBe(true);
  });
  it("rejects invalid time", () => {
    const r = appointmentCreateSchema.safeParse({
      patientId: UUID,
      doctorId: UUID,
      serviceId: UUID,
      date: "2026-01-15",
      time: "25:00",
    });
    expect(r.success).toBe(false);
  });
});
