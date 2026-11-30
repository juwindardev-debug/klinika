import { describe, expect, it } from "vitest";
import { generateSlots, overlaps } from "@/lib/domain/slots";
import { buildJakartaInstant } from "@/lib/utils/format";

// 2026-01-15 is a Thursday (weekday 4).
const DATE = "2026-01-15";
const THURSDAY = 4;

describe("overlaps", () => {
  it("detects overlapping intervals", () => {
    const a = { start: new Date("2026-01-15T09:00:00+07:00"), end: new Date("2026-01-15T09:30:00+07:00") };
    const b = { start: new Date("2026-01-15T09:15:00+07:00"), end: new Date("2026-01-15T09:45:00+07:00") };
    expect(overlaps(a, b)).toBe(true);
  });
  it("treats touching intervals as non-overlapping", () => {
    const a = { start: new Date("2026-01-15T09:00:00+07:00"), end: new Date("2026-01-15T09:30:00+07:00") };
    const b = { start: new Date("2026-01-15T09:30:00+07:00"), end: new Date("2026-01-15T10:00:00+07:00") };
    expect(overlaps(a, b)).toBe(false);
  });
});

describe("generateSlots", () => {
  const windows = [{ weekday: THURSDAY, startTime: "09:00", endTime: "11:00", slotMinutes: 30 }];

  it("generates slots across the window for a 30-min service", () => {
    const slots = generateSlots({ dateStr: DATE, windows, durationMin: 30, busy: [] });
    expect(slots.map((s) => s.start.getTime())).toEqual([
      buildJakartaInstant(DATE, "09:00").getTime(),
      buildJakartaInstant(DATE, "09:30").getTime(),
      buildJakartaInstant(DATE, "10:00").getTime(),
      buildJakartaInstant(DATE, "10:30").getTime(),
    ]);
    expect(slots.every((s) => s.available)).toBe(true);
  });

  it("marks slots overlapping a busy interval as unavailable", () => {
    const busy = [
      { start: buildJakartaInstant(DATE, "09:30"), end: buildJakartaInstant(DATE, "10:00") },
    ];
    const slots = generateSlots({ dateStr: DATE, windows, durationMin: 30, busy });
    const byTime = new Map(slots.map((s) => [s.start.getTime(), s.available]));
    expect(byTime.get(buildJakartaInstant(DATE, "09:00").getTime())).toBe(true);
    expect(byTime.get(buildJakartaInstant(DATE, "09:30").getTime())).toBe(false);
  });

  it("returns no slots for a day without a matching window", () => {
    const slots = generateSlots({ dateStr: "2026-01-18", windows, durationMin: 30, busy: [] }); // Sunday
    expect(slots).toHaveLength(0);
  });

  it("does not generate a slot that would run past the window end", () => {
    const slots = generateSlots({ dateStr: DATE, windows, durationMin: 45, busy: [] });
    // 10:30 start would end at 11:15 > 11:00, so excluded.
    const times = slots.map((s) => s.start.getTime());
    expect(times).not.toContain(buildJakartaInstant(DATE, "10:30").getTime());
  });
});
