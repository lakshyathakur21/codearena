interface RateEntry {
  timestamps: number[];
}

const buckets = new Map<string, RateEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

/**
 * Sliding-window in-memory rate limiter for API routes.
 * Note: For multi-instance production deployments, replace backing store with Redis/Upstash.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const existing = buckets.get(key);

  const timestamps = existing
    ? existing.timestamps.filter((t) => t > windowStart)
    : [];

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetMs: Math.max(0, oldest + windowMs - now),
    };
  }

  timestamps.push(now);
  buckets.set(key, { timestamps });

  // Opportunistic cleanup to bound memory usage
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets.entries()) {
      if (v.timestamps.every((t) => t <= windowStart)) {
        buckets.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - timestamps.length),
    resetMs: windowMs,
  };
}

export function resetRateLimitsForTests() {
  buckets.clear();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}
