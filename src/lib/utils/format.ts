/**
 * Formatting & date helpers.
 *
 * The app's operating timezone is Asia/Jakarta (UTC+7, fixed offset, no DST).
 * We build instants from local date/time strings using an explicit `+07:00`
 * offset, and format back using `Intl` with `timeZone: "Asia/Jakarta"`.
 */

export const TZ = "Asia/Jakarta";
const TZ_OFFSET = "+07:00";

export const WEEKDAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] as const;
export const WEEKDAYS_ID_LONG = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

/** Format integer cents as Indonesian Rupiah, e.g. 15000000 -> "Rp150.000". */
export function formatIDR(cents: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(cents) / 100);
}

/** "HH:mm" in Asia/Jakarta for a Date. */
export function formatTimeHM(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TZ,
  }).format(date);
}

/** Long date, e.g. "Kamis, 15 Januari 2026" (Asia/Jakarta). */
export function formatDateLong(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(date);
}

/** Short date, e.g. "15 Jan 2026". */
export function formatDateShort(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TZ,
  }).format(date);
}

/** Today's date in Asia/Jakarta as "YYYY-MM-DD". */
export function jakartaToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TZ,
  }).format(new Date());
  return parts; // en-CA yields YYYY-MM-DD
}

/** Weekday index (0=Sun..6=Sat) for a "YYYY-MM-DD" date in Jakarta. */
export function jakartaWeekday(dateStr: string): number {
  return new Date(`${dateStr}T12:00:00${TZ_OFFSET}`).getUTCDay();
}

/** Add days to a "YYYY-MM-DD" string, returning "YYYY-MM-DD". */
export function addDaysStr(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00${TZ_OFFSET}`);
  d.setUTCDate(d.getUTCDate() + days);
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TZ,
  }).format(d);
}

/** Build a UTC Date instant from a Jakarta local date + "HH:mm" time. */
export function buildJakartaInstant(dateStr: string, timeStr: string): Date {
  return new Date(`${dateStr}T${timeStr}:00${TZ_OFFSET}`);
}

/** UTC [start, end) bounds for a Jakarta calendar day. */
export function dayRangeJakarta(dateStr: string): [Date, Date] {
  const start = new Date(`${dateStr}T00:00:00${TZ_OFFSET}`);
  const end = new Date(start.getTime() + 86400000);
  return [start, end];
}

/** Format a "HH:MM:SS" DB time value as "HH:mm". */
export function timeToString(value: string): string {
  return value.slice(0, 5);
}
