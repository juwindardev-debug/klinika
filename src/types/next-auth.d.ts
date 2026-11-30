import type { Role } from "@/lib/auth/permissions";
import type { DefaultSession } from "next-auth";

/**
 * Extend Auth.js types with our application fields.
 * The session carries the active tenant + role so server components and
 * route handlers can authorize without extra round-trips.
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role | null;
      tenantId: string | null;
      tenantSlug: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    role?: Role | null;
    tenantId?: string | null;
    tenantSlug?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: Role | null;
    tenantId: string | null;
    tenantSlug: string | null;
  }
}
