"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/lib/auth";
import { registerSchema, loginSchema } from "@/lib/validators/auth";
import { registerOrganization, ServiceError } from "@/lib/services/auth-service";

export type ActionState = { error?: string; success?: string } | undefined;

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/app",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      // Record failed login attempts (no actor id known).
      const { logAudit } = await import("@/lib/services/audit");
      await logAudit({
        tenantId: null,
        actorId: null,
        action: "auth.login_failed",
        metadata: { email: parsed.data.email },
      });
      return { error: "Email atau password salah." };
    }
    throw error; // NEXT_REDIRECT must propagate
  }
  return undefined;
}

export async function registerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    orgName: formData.get("orgName"),
    slug: formData.get("slug") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  try {
    await registerOrganization({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      orgName: parsed.data.orgName,
      slug: parsed.data.slug || undefined,
    });
  } catch (error) {
    if (error instanceof ServiceError) return { error: error.message };
    throw error;
  }

  // Auto sign-in after successful registration.
  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/app",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Akun dibuat, tetapi login otomatis gagal. Silakan masuk." };
    }
    throw error;
  }
  return undefined;
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

export async function acceptInviteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { acceptInvitation, ServiceError: SE } = await import("@/lib/services/auth-service");
  const token = String(formData.get("token") ?? "");
  const name = String(formData.get("name") ?? "");
  const password = String(formData.get("password") ?? "");

  try {
    const result = await acceptInvitation({
      token,
      name: name || undefined,
      password: password || undefined,
    });
    redirect(`/login?invited=${encodeURIComponent(result.email)}`);
  } catch (error) {
    if (error instanceof SE) return { error: error.message };
    throw error;
  }
}
