/**
 * Edge-safe Auth.js configuration.
 *
 * This file MUST NOT import the database or any Node-only module, because it is
 * used by `middleware.ts` which runs on the edge runtime. The full config
 * (with the credentials provider that hits the DB) lives in `./index.ts`.
 */
import type { NextAuthConfig } from "next-auth";
import type { Role } from "@/lib/auth/permissions";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  trustHost: true,
  providers: [], // populated in the full config (index.ts)
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role ?? null;
        token.tenantId = user.tenantId ?? null;
        token.tenantSlug = user.tenantSlug ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as Role | null) ?? null;
        session.user.tenantId = (token.tenantId as string | null) ?? null;
        session.user.tenantSlug = (token.tenantSlug as string | null) ?? null;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
