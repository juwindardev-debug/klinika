/** Plan limit helpers (pure, testable). */
export interface PlanLimits {
  maxStaff: number;
  maxAppointmentsMonth: number;
}

export function staffQuotaExceeded(current: number, limits: PlanLimits): boolean {
  return current >= limits.maxStaff;
}

export function appointmentQuotaExceeded(current: number, limits: PlanLimits): boolean {
  return current >= limits.maxAppointmentsMonth;
}

export function remaining(current: number, max: number): number {
  return Math.max(0, max - current);
}

/** 0..1 usage ratio (capped at 1). */
export function usageRatio(current: number, max: number): number {
  if (max <= 0) return 1;
  return Math.min(1, current / max);
}
