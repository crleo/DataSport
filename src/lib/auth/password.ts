import crypto from "node:crypto";

/**
 * Verifies a plaintext password against APP_PASSWORD_HASH ("saltHex:scryptHex")
 * or falls back to APP_PASSWORD (plaintext env, primarily for local dev).
 */
export function verifyAppPassword(candidate: string): boolean {
  if (!candidate) return false;

  const hashEnv = process.env.APP_PASSWORD_HASH?.trim();
  if (hashEnv) {
    const [salt, storedHex] = hashEnv.split(":");
    if (!salt || !storedHex) return false;
    const storedBuf = Buffer.from(storedHex, "hex");
    const derived = crypto.scryptSync(candidate, salt, storedBuf.length);
    return (
      derived.length === storedBuf.length &&
      crypto.timingSafeEqual(derived, storedBuf)
    );
  }

  const plainEnv = process.env.APP_PASSWORD ?? "plansport-dev";
  const a = crypto.createHash("sha256").update(candidate).digest();
  const b = crypto.createHash("sha256").update(plainEnv).digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies an API key sent via Authorization: Bearer <key> or X-API-Key header
 * against IMPORT_API_KEY env variable.
 */
export function verifyImportApiKey(candidate: string | null | undefined): boolean {
  const expected = process.env.IMPORT_API_KEY?.trim();
  if (!expected || !candidate) return false;
  const a = crypto.createHash("sha256").update(candidate.trim()).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
