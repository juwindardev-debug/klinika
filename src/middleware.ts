import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { isStaffRole, type Role } from "@/lib/auth/permissions";

// Edge-safe: only reads the JWT, never touches the database.
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const path = nextUrl.pathname;
  const session = req.auth;
  const isLoggedIn = !!session?.user;

  const isAuthPage = path === "/login" || path === "/register";

  // Redirect authenticated users away from auth pages.
  if (isAuthPage && isLoggedIn) {
    return NextResponse.redirect(new URL("/app", nextUrl));
  }

  // Protect the staff app area.
  if (path.startsWith("/app")) {
    if (!isLoggedIn) {
      const url = new URL("/login", nextUrl);
      url.searchParams.set("callbackUrl", path);
      return NextResponse.redirect(url);
    }
    if (!isStaffRole(session.user.role as Role)) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/app/:path*", "/login", "/register"],
};
