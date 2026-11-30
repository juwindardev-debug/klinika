/**
 * Password hashing — Argon2id (RFC 9106 recommended profile).
 *
 * Uses `hash-wasm` (WASM) so it works in both the Node runtime and on
 * Cloudflare Workers (edge) without native bindings.
 *
 * Parameters (OWASP baseline for Argon2id):
 *  - memorySize: 19456 KiB (19 MiB)
 *  - iterations: 2
 *  - parallelism: 1
 * Output is the standard PHC-encoded string ($argon2id$v=19$m=...,t=...,p=...$salt$hash)
 * which embeds the salt and params, so verification is self-describing.
 */
import { argon2id, argon2Verify } from "hash-wasm";

const PARAMS = {
  parallelism: 1,
  iterations: 2,
  memorySize: 19456,
  hashLength: 32,
} as const;

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return argon2id({
    password,
    salt,
    ...PARAMS,
    outputType: "encoded",
  });
}

export async function verifyPassword(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  try {
    return await argon2Verify({ password, hash: encodedHash });
  } catch {
    return false;
  }
}
