import { z } from "zod";
import { ROLES } from "@/lib/auth/permissions";

export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter.")
  .max(128, "Password terlalu panjang.");

export const loginSchema = z.object({
  email: z.string().trim().email("Email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
  email: z.string().trim().email("Email tidak valid."),
  password: passwordSchema,
  orgName: z.string().trim().min(2, "Nama klinik minimal 2 karakter.").max(100),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{3,40}$/, "Slug hanya huruf kecil, angka, dan tanda hubung (3–40).")
    .optional()
    .or(z.literal("")),
});

// Roles that may be invited (owner is never invited).
export const INVITABLE_ROLES = ["admin", "doctor", "receptionist"] as const;
export type InvitableRole = (typeof INVITABLE_ROLES)[number];

export const inviteSchema = z.object({
  email: z.string().trim().email("Email tidak valid."),
  role: z.enum(INVITABLE_ROLES),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(10, "Token tidak valid."),
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80).optional(),
  password: passwordSchema.optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type InviteInput = z.infer<typeof inviteSchema>;

/** Roles each actor role is permitted to invite. */
export const INVITE_ALLOWED_BY: Record<string, InvitableRole[]> = {
  owner: ["admin", "doctor", "receptionist"],
  admin: ["doctor", "receptionist"],
};

export function isRole(value: string): boolean {
  return (ROLES as readonly string[]).includes(value);
}
