const buckets = new Map();
const MAX_KEYS = 2000;

function getClientIp(request) {
  const forwarded = request?.headers?.get?.('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request?.headers?.get?.('x-real-ip')?.trim();
  return realIp || 'local';
}

function pruneBuckets(now, windowMs) {
  if (buckets.size < MAX_KEYS) return;
  for (const [key, entry] of buckets.entries()) {
    if (now - entry.windowStart >= windowMs) {
      buckets.delete(key);
    }
  }
  if (buckets.size >= MAX_KEYS) {
    buckets.clear();
  }
}

export function createRateLimiter({ name, maxAttempts = 20, windowMs = 10 * 60 * 1000 }) {
  return {
    check(identifier, now = Date.now()) {
      pruneBuckets(now, windowMs);
      const key = `${name}:${identifier}`;
      const existing = buckets.get(key);

      if (!existing || now - existing.windowStart >= windowMs) {
        buckets.set(key, { count: 1, windowStart: now });
        return { allowed: true, remaining: maxAttempts - 1, retryAfterSeconds: 0 };
      }

      if (existing.count >= maxAttempts) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((existing.windowStart + windowMs - now) / 1000)
        );
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - existing.count),
        retryAfterSeconds: 0,
      };
    },
    reset(identifier) {
      buckets.delete(`${name}:${identifier}`);
    },
  };
}

export const loginRateLimiter = createRateLimiter({
  name: 'admin-login',
  maxAttempts: 10,
  windowMs: 15 * 60 * 1000,
});

export const publicWriteRateLimiter = createRateLimiter({
  name: 'public-write',
  maxAttempts: 25,
  windowMs: 10 * 60 * 1000,
});

export const orderLookupRateLimiter = createRateLimiter({
  name: 'order-lookup',
  maxAttempts: 20,
  windowMs: 10 * 60 * 1000,
});

export function enforceRateLimit(request, limiter, customSuffix = '') {
  const ip = getClientIp(request);
  const key = customSuffix ? `${ip}:${customSuffix}` : ip;
  const result = limiter.check(key);
  if (!result.allowed) {
    const err = new Error('Too many requests. Please wait a moment and try again.');
    err.status = 429;
    err.retryAfterSeconds = result.retryAfterSeconds;
    throw err;
  }
  return result;
}
