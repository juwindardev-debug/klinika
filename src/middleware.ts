import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { isStaffRole, type Role } from "@/lib/auth/permissions";

// Edge-safe: only reads the JWT, never touches the database.
const { auth } = NextAuth(authConfig);

const isDev = process.env.NODE_ENV !== "production";

/** Build a per-request nonce-based Content-Security-Policy (for HTML pages). */
function buildCsp(nonce: string): string {
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;
  const connectSrc = isDev ? "'self' ws: wss:" : "'self'";
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    isDev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

export default auth((req) => {
  const { nextUrl } = req;
  const path = nextUrl.pathname;
  const session = req.auth;
  const isLoggedIn = !!session?.user;

  const isAuthPage = path === "/login" || path === "/register";

  // --- Authorization / redirects ---
  let response: NextResponse | null = null;
  if (isAuthPage && isLoggedIn) {
    response = NextResponse.redirect(new URL("/app", nextUrl));
  } else if (path.startsWith("/app")) {
    if (!isLoggedIn) {
      const url = new URL("/login", nextUrl);
      url.searchParams.set("callbackUrl", path);
      response = NextResponse.redirect(url);
    } else if (!isStaffRole(session.user.role as Role)) {
      response = NextResponse.redirect(new URL("/login", nextUrl));
    }
  }

  // --- Per-request nonce + CSP (HTML pages only; /api is excluded by matcher) ---
  // Use btoa (not Buffer) so this runs on Node, edge, and Netlify/CF runtimes.
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const out =
    response ?? NextResponse.next({ request: { headers: requestHeaders } });
  // Only CSP here; the other security headers are set globally in next.config.ts.
  out.headers.set("Content-Security-Policy", csp);
  return out;
});

export const config = {
  // Run on HTML pages only. Excludes /api (so Auth.js route handlers own their
  // cookies — avoids duplicate CSRF cookies), Next internals, and static files.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|yaml|woff|woff2)$).*)",
  ],
};
