/**
 * Appointment status state machine (pure, testable).
 *
 * Lifecycle:
 *   booked → confirmed → arrived → in_progress → completed
 *   (booked|confirmed|arrived) → cancelled | no_show
 *
 * Completed / cancelled / no_show are terminal.
 */
export const APPOINTMENT_STATUSES = [
  "booked",
  "confirmed",
  "arrived",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

const TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  booked: ["confirmed", "arrived", "cancelled", "no_show"],
  confirmed: ["arrived", "cancelled", "no_show"],
  arrived: ["in_progress", "cancelled", "no_show"],
  in_progress: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};

export const TERMINAL_STATUSES: AppointmentStatus[] = [
  "completed",
  "cancelled",
  "no_show",
];

/** Statuses that do NOT occupy a time slot (released). */
export const NON_BLOCKING_STATUSES: AppointmentStatus[] = ["cancelled", "no_show"];

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function allowedTransitions(from: AppointmentStatus): AppointmentStatus[] {
  return TRANSITIONS[from] ?? [];
}

export function isTerminal(status: AppointmentStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function isBlocking(status: AppointmentStatus): boolean {
  return !NON_BLOCKING_STATUSES.includes(status);
}
