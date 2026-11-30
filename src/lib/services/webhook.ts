/**
 * Mock webhook signing/verification (HMAC-SHA256) using Web Crypto so it works
 * on Node and edge. Mirrors how real providers sign payloads (e.g. Stripe).
 */

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacHex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return toHex(sig);
}

export async function signMockPayload(secret: string, body: string): Promise<string> {
  return hmacHex(secret, body);
}

export async function verifyMockSignature(
  secret: string,
  body: string,
  signature: string | null,
): Promise<boolean> {
  if (!signature) return false;
  const expected = await hmacHex(secret, body);
  return timingSafeEqualHex(expected, signature);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/* ------------------------- outgoing webhook signing ------------------------ */

/**
 * Sign an outgoing webhook like Stripe: HMAC over `${timestamp}.${body}`.
 * Header format: `t=<unix>,v1=<hex>`.
 */
export async function signWebhookPayload(
  secret: string,
  timestamp: number,
  body: string,
): Promise<string> {
  const sig = await hmacHex(secret, `${timestamp}.${body}`);
  return `t=${timestamp},v1=${sig}`;
}

export async function verifyWebhookPayload(
  secret: string,
  header: string | null,
  body: string,
  toleranceSec = 300,
): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i), kv.slice(i + 1)];
    }),
  ) as { t?: string; v1?: string };
  if (!parts.t || !parts.v1) return false;
  const ts = Number(parts.t);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > toleranceSec) return false;
  const expected = await hmacHex(secret, `${parts.t}.${body}`);
  return timingSafeEqualHex(expected, parts.v1);
}

/* --------------------------- secret encryption ----------------------------- */

/** Derive a 32-byte AES key from an env secret (or AUTH_SECRET fallback). */
async function encryptionKey(): Promise<CryptoKey> {
  const material =
    process.env.WEBHOOK_ENC_KEY || process.env.AUTH_SECRET || "klinika-dev-encryption-key";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

function b64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(str: string): Uint8Array {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** AES-256-GCM encrypt; output is base64(iv || ciphertext). */
export async function encryptSecret(plaintext: string): Promise<string> {
  const key = await encryptionKey();
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext)),
  );
  const combined = new Uint8Array(iv.length + ct.length);
  combined.set(iv, 0);
  combined.set(ct, iv.length);
  return b64(combined);
}

export async function decryptSecret(encoded: string): Promise<string> {
  const key = await encryptionKey();
  const combined = unb64(encoded);
  const iv = combined.slice(0, 12);
  const ct = combined.slice(12);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(pt);
}

/* ------------------------------- generators -------------------------------- */

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function generateWebhookSecret(): string {
  return `whsec_${randomHex(24)}`;
}

/** Create an API key: returns the raw key (shown once) + its SHA-256 hash + prefix. */
export async function generateApiKey(): Promise<{
  raw: string;
  hash: string;
  prefix: string;
}> {
  const raw = `klk_live_${randomHex(20)}`;
  const hash = await hmacHex("api-key-hash", raw); // stable hex digest
  return { raw, hash, prefix: raw.slice(0, 14) };
}

/** Hash a presented API key for lookup (must match generateApiKey.hash). */
export async function hashApiKey(raw: string): Promise<string> {
  return hmacHex("api-key-hash", raw);
}
