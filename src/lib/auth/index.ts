/**
 * Full Auth.js instance (Node runtime).
 *
 * Uses a Credentials provider backed by the database with Argon2id verification.
 * Sessions are JWT-based (required for the Credentials provider) and carry the
 * active tenant + role, enabling edge-safe authorization in middleware.
 */
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { authConfig } from "./config";
import { verifyPassword } from "./password";
import { db } from "@/lib/db";
import { users, memberships, tenants } from "@/lib/db/schema";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.trim().toLowerCase();

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (!user) return null;

        const valid = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        // Resolve the active membership (tenant + role). A user may belong to
        // several tenants; M1 uses the first active one (tenant switcher later).
        const [membership] = await db
          .select()
          .from(memberships)
          .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")))
          .limit(1);

        let tenantSlug: string | null = null;
        if (membership) {
          const [tenant] = await db
            .select({ slug: tenants.slug })
            .from(tenants)
            .where(eq(tenants.id, membership.tenantId))
            .limit(1);
          tenantSlug = tenant?.slug ?? null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: membership?.role ?? null,
          tenantId: membership?.tenantId ?? null,
          tenantSlug,
        };
      },
    }),
  ],
});
