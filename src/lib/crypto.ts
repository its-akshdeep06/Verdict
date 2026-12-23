import crypto from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * High-entropy cryptographically secure shareable team join code.
 * Generates 12 random characters (~60 bits of entropy) formatted as VRD-XXXX-XXXX-XXXX.
 */
export function generateSecureJoinCode(prefix = "VRD"): string {
  const bytes = crypto.randomBytes(12);
  let raw = "";
  for (let i = 0; i < 12; i++) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${prefix}-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

/**
 * Normalize join code before hashing or comparison so user spacing/casing works reliably.
 */
export function normalizeJoinCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * Cryptographic SHA-256 hash stored in PostgreSQL — plaintext join codes and invite tokens
 * are NEVER stored in the database.
 */
export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function hashJoinCode(code: string): string {
  return hashToken(`join:${normalizeJoinCode(code)}`);
}

/**
 * 256-bit URL-safe opaque invitation token for judge, organizer, and team email invites.
 */
export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sha256Json(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}
