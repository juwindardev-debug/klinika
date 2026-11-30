import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { isStaffRole, type Role } from "@/lib/auth/permissions";

// Edge-safe: only reads the JWT, never touches the database.
const { auth } = NextAuth(authConfig);

const isDev = process.env.NODE_ENV !== "production";

/** Build a per-request nonce-based Content-Security-Policy. */
function buildCsp(nonce: string): string {
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;
  const connectSrc = isDev ? "'self' ws: wss:" : "'self'";
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    // Tailwind and chart libraries emit inline styles.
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

  // --- Authorization / redirects (only for app + auth pages) ---
  let redirect: NextResponse | null = null;
  if (isAuthPage && isLoggedIn) {
    redirect = NextResponse.redirect(new URL("/app", nextUrl));
  } else if (path.startsWith("/app")) {
    if (!isLoggedIn) {
      const url = new URL("/login", nextUrl);
      url.searchParams.set("callbackUrl", path);
      redirect = NextResponse.redirect(url);
    } else if (!isStaffRole(session.user.role as Role)) {
      redirect = NextResponse.redirect(new URL("/login", nextUrl));
    }
  }

  // --- Per-request nonce + CSP (applied to every HTML route) ---
  // Use btoa (not Buffer) so this runs on Node, edge, and Netlify/CF runtimes.
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js reads the nonce from this request header to tag its own scripts.
  requestHeaders.set("Content-Security-Policy", csp);

  const response =
    redirect ?? NextResponse.next({ request: { headers: requestHeaders } });

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (!isDev) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }
  return response;
});

export const config = {
  // Run on all routes except Next internals and static assets.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|yaml|woff|woff2)$).*)",
  ],
};
