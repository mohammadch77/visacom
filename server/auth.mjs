import crypto from "node:crypto";

/**
 * سیستم احراز هویت امن پنل ادمین (scrypt + HMAC-SHA256 Signed HttpOnly Cookie)
 */

const SESSION_COOKIE = "visacam_admin_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // ۷ روز

// محدودیت تلاش ورود برای جلوگیری از Brute-Force
const loginAttempts = new Map();

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  const derived = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSessionToken(username, secret) {
  const payload = {
    u: username,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(8).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token, secret) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function getAdminSession(req, secret) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  return verifySessionToken(token, secret);
}

export function buildSessionCookie(token, isHttps = false) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function checkLoginRateLimit(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxFails = 8;
  const key = ip || "unknown";
  const fails = (loginAttempts.get(key) || []).filter((ts) => now - ts < windowMs);
  if (fails.length >= maxFails) {
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - fails[0])) / 1000) };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const key = ip || "unknown";
  const fails = (loginAttempts.get(key) || []).filter((ts) => now - ts < windowMs);
  fails.push(now);
  loginAttempts.set(key, fails);
}

export function clearLoginFailures(ip) {
  loginAttempts.delete(ip || "unknown");
}
