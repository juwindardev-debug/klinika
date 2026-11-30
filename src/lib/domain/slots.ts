/**
 * Slot generation & overlap detection (pure, testable).
 *
 * Given a doctor's working window(s) for a day, a service duration, and the
 * doctor's existing (blocking) appointments, produce bookable candidate slots.
 */
import { buildJakartaInstant, jakartaWeekday } from "@/lib/utils/format";

export interface ScheduleWindow {
  weekday: number; // 0=Sun..6=Sat
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  slotMinutes: number;
}

export interface BusyInterval {
  start: Date;
  end: Date;
}

export interface Slot {
  start: Date;
  end: Date;
  available: boolean;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToHHMM(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Do two half-open [start,end) intervals overlap? */
export function overlaps(a: BusyInterval, b: BusyInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Generate candidate slots for `dateStr` (YYYY-MM-DD, Jakarta) for a service of
 * `durationMin`, at `stepMinutes` increments within each matching window.
 * A slot is `available` when it does not overlap any busy interval.
 */
export function generateSlots(params: {
  dateStr: string;
  windows: ScheduleWindow[];
  durationMin: number;
  busy: BusyInterval[];
  stepMinutes?: number;
}): Slot[] {
  const { dateStr, windows, durationMin, busy } = params;
  const weekday = jakartaWeekday(dateStr);
  const step = params.stepMinutes ?? 15;
  const slots: Slot[] = [];

  for (const w of windows) {
    if (w.weekday !== weekday) continue;
    const winStart = toMinutes(w.startTime);
    const winEnd = toMinutes(w.endTime);
    // Step across the window by the doctor's slot size (fallback to step).
    const increment = w.slotMinutes > 0 ? w.slotMinutes : step;
    for (let m = winStart; m + durationMin <= winEnd; m += increment) {
      const start = buildJakartaInstant(dateStr, minutesToHHMM(m));
      const end = new Date(start.getTime() + durationMin * 60000);
      const available = !busy.some((b) => overlaps({ start, end }, b));
      slots.push({ start, end, available });
    }
  }

  // De-duplicate identical start times (overlapping windows), keep first.
  const seen = new Set<number>();
  return slots.filter((s) => {
    const k = s.start.getTime();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
