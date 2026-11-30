"use server";

import { requirePermission } from "@/lib/auth/session";
import { inviteSchema, INVITE_ALLOWED_BY } from "@/lib/validators/auth";
import { inviteStaff, ServiceError } from "@/lib/services/auth-service";
import type { Role } from "@/lib/auth/permissions";

export type InviteResult =
  | { error?: string; success?: string; invitePath?: string }
  | undefined;

export async function inviteStaffAction(
  _prev: InviteResult,
  formData: FormData,
): Promise<InviteResult> {
  const session = await requirePermission("staff:manage");
  const actorRole = session.user.role as Role;

  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  // Role-based invitation limits (owner may invite admin; admin may not).
  const allowed = INVITE_ALLOWED_BY[actorRole] ?? [];
  if (!allowed.includes(parsed.data.role)) {
    return { error: "Anda tidak berwenang mengundang peran tersebut." };
  }

  if (!session.user.tenantId) {
    return { error: "Konteks organisasi tidak ditemukan." };
  }

  try {
    const { token } = await inviteStaff({
      tenantId: session.user.tenantId,
      actorId: session.user.id,
      email: parsed.data.email,
      role: parsed.data.role,
    });
    return {
      success: "Undangan dibuat. Bagikan tautan berikut ke staf.",
      invitePath: `/accept-invite?token=${token}`,
    };
  } catch (error) {
    if (error instanceof ServiceError) return { error: error.message };
    throw error;
  }
}
