import { describe, expect, it } from "vitest";
import {
  allowedTransitions,
  canTransition,
  isBlocking,
  isTerminal,
  type AppointmentStatus,
} from "@/lib/domain/appointment-status";

describe("appointment status machine", () => {
  it("allows the happy path", () => {
    expect(canTransition("booked", "confirmed")).toBe(true);
    expect(canTransition("confirmed", "arrived")).toBe(true);
    expect(canTransition("arrived", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "completed")).toBe(true);
  });

  it("allows cancellation from active states", () => {
    expect(canTransition("booked", "cancelled")).toBe(true);
    expect(canTransition("confirmed", "cancelled")).toBe(true);
    expect(canTransition("arrived", "cancelled")).toBe(true);
  });

  it("rejects invalid jumps", () => {
    expect(canTransition("booked", "completed")).toBe(false);
    expect(canTransition("completed", "booked")).toBe(false);
    expect(canTransition("cancelled", "arrived")).toBe(false);
  });

  it("marks terminal states", () => {
    (["completed", "cancelled", "no_show"] as AppointmentStatus[]).forEach((s) =>
      expect(isTerminal(s)).toBe(true),
    );
    expect(isTerminal("booked")).toBe(false);
  });

  it("terminal states have no outgoing transitions", () => {
    expect(allowedTransitions("completed")).toEqual([]);
    expect(allowedTransitions("cancelled")).toEqual([]);
    expect(allowedTransitions("no_show")).toEqual([]);
  });

  it("cancelled/no_show do not block slots", () => {
    expect(isBlocking("cancelled")).toBe(false);
    expect(isBlocking("no_show")).toBe(false);
    expect(isBlocking("booked")).toBe(true);
    expect(isBlocking("arrived")).toBe(true);
  });
});
