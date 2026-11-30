import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Security headers (incl. per-request nonce-based CSP) are applied in
  // src/middleware.ts so they can carry a nonce. See docs/08-qa-and-security.md.
};

export default nextConfig;
