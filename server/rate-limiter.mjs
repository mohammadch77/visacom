/**
 * محدودیت نرخ ارسال (Rate Limiting) مطابق سند پروژه:
 * حداکثر ۳ ارسال موفق در هر ۱۵ دقیقه برای هر IP
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 3;

const ipBuckets = new Map();

export function checkRateLimit(ip) {
  const now = Date.now();
  const key = ip || "unknown";
  const timestamps = (ipBuckets.get(key) || []).filter((ts) => now - ts < WINDOW_MS);

  if (timestamps.length >= MAX_REQUESTS) {
    const retryAfterSec = Math.ceil((WINDOW_MS - (now - timestamps[0])) / 1000);
    return { allowed: false, retryAfterSec };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function recordSubmission(ip) {
  const now = Date.now();
  const key = ip || "unknown";
  const timestamps = (ipBuckets.get(key) || []).filter((ts) => now - ts < WINDOW_MS);
  timestamps.push(now);
  ipBuckets.set(key, timestamps);
}
