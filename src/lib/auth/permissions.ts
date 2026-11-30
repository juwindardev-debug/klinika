/**
 * RBAC — single source of truth for roles and permissions.
 *
 * Used by:
 *  - server guards (`can()` / `requirePermission()`),
 *  - API route handlers,
 *  - UI (to hide actions the user cannot perform — defense in depth).
 *
 * The permission set mirrors the matrix in docs/02-architecture.md §4.
 * "own"-scoped permissions (e.g. a doctor acting on their own appointments)
 * are enforced at the service layer, not here.
 */

export const ROLES = ["owner", "admin", "doctor", "receptionist", "patient"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  // Organization & billing
  "org:manage",
  "billing:manage",
  // Staff & roles
  "staff:manage",
  // Services & schedules
  "service:read",
  "service:manage",
  "schedule:read",
  "schedule:manage",
  // Appointments
  "appointment:read",
  "appointment:manage",
  // Patients
  "patient:read",
  "patient:manage",
  // Medical notes
  "note:read",
  "note:manage",
  // Analytics & audit
  "analytics:read",
  "audit:read",
  // API & webhooks
  "apikey:manage",
  // Public self-booking (patients)
  "booking:self",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: [
    "org:manage",
    "billing:manage",
    "staff:manage",
    "service:read",
    "service:manage",
    "schedule:read",
    "schedule:manage",
    "appointment:read",
    "appointment:manage",
    "patient:read",
    "patient:manage",
    "note:read",
    "note:manage",
    "analytics:read",
    "audit:read",
    "apikey:manage",
  ],
  admin: [
    "staff:manage",
    "service:read",
    "service:manage",
    "schedule:read",
    "schedule:manage",
    "appointment:read",
    "appointment:manage",
    "patient:read",
    "patient:manage",
    "note:read",
    "note:manage",
    "analytics:read",
    "audit:read",
    "apikey:manage",
  ],
  doctor: [
    "service:read",
    "schedule:read",
    "appointment:read",
    "appointment:manage",
    "patient:read",
    "note:read",
    "note:manage",
    "analytics:read",
  ],
  receptionist: [
    "service:read",
    "schedule:read",
    "appointment:read",
    "appointment:manage",
    "patient:read",
    "patient:manage",
  ],
  patient: ["booking:self"],
};

/** Does `role` hold `permission`? */
export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/** All permissions for a role. */
export function permissionsFor(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

/** Roles allowed to access the staff application area (i.e. not patients). */
export const STAFF_ROLES: readonly Role[] = ["owner", "admin", "doctor", "receptionist"];

export function isStaffRole(role: Role | null | undefined): boolean {
  return !!role && STAFF_ROLES.includes(role);
}
