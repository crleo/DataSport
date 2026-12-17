export const SESSION_COOKIE_NAME = "plansport_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.APP_PASSWORD_HASH ||
    process.env.APP_PASSWORD ||
    "plansport-dev-insecure-secret-change-me"
  );
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hmacSha256Hex(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const ba = hexToBytes(a);
  const bb = hexToBytes(b);
  if (!ba || !bb || ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

export async function createSessionToken(nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const exp = nowSec + SESSION_TTL_SECONDS;
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const payload = `v2.${exp}.${bytesToHex(nonceBytes)}`;
  const sig = await hmacSha256Hex(payload, getSessionSecret());
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v2") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp <= nowSec) return false;
  const payload = `${parts[0]}.${parts[1]}.${parts[2]}`;
  const expected = await hmacSha256Hex(payload, getSessionSecret());
  return timingSafeEqualHex(parts[3], expected);
}
