/**
 * Server-side authorization helpers (used in server components / actions /
 * route handlers). These read the Auth.js session and enforce role/permission.
 */
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  can,
  isStaffRole,
  type Permission,
  type Role,
} from "@/lib/auth/permissions";

export async function getSession() {
  return auth();
}

/** Require any authenticated staff member (owner/admin/doctor/receptionist). */
export async function requireStaffSession() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  if (!isStaffRole(session.user.role as Role)) {
    // Patients are not allowed in the staff area.
    redirect("/login");
  }
  return session;
}

/** Require a specific permission; redirect to the dashboard if lacking it. */
export async function requirePermission(permission: Permission) {
  const session = await requireStaffSession();
  if (!can(session.user.role as Role, permission)) {
    redirect("/app?forbidden=1");
  }
  return session;
}
