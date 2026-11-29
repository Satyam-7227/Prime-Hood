import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

/**
 * Upstash Redis & Ratelimit client (lazy-initialized).
 *
 * Used for: rate limiting, short-lived coordination, and provider token cache.
 * NOT authoritative for inventory — PostgreSQL is the source of truth.
 *
 * Required env vars for Upstash REST API:
 *   UPSTASH_REDIS_REST_URL=https://your-db.upstash.io
 *   UPSTASH_REDIS_REST_TOKEN=your-rest-token
 *
 * Lazy initialization ensures `next build` and static analysis never fail
 * when Redis env vars are absent at build time.
 */

let _redisInstance: Redis | null = null;
let _warnedMissingRedis = false;

function hasUpstashEnv(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return Boolean(url && token && url.startsWith("https://"));
}

/**
 * Returns a configured Upstash Redis client, or null if env vars are absent.
 * Throws in production if Redis is required but unconfigured.
 */
export function getRedis(): Redis | null {
  if (_redisInstance) return _redisInstance;

  if (!hasUpstashEnv()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN in production"
      );
    }
    if (!_warnedMissingRedis) {
      _warnedMissingRedis = true;
      console.warn(
        "[Redis] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set — running without Redis cache in non-production"
      );
    }
    return null;
  }

  _redisInstance = Redis.fromEnv();
  return _redisInstance;
}

/**
 * Safe cache facade used by adapters like Shiprocket token caching.
 * Gracefully degrades to no-op cache in local dev when Redis is absent;
 * requires Redis in production.
 */
export const redis = {
  async get<TData = string>(key: string): Promise<TData | null> {
    const client = getRedis();
    if (!client) return null;
    return client.get<TData>(key);
  },
  async setex(key: string, seconds: number, value: string): Promise<void> {
    const client = getRedis();
    if (!client) return;
    await client.setex(key, seconds, value);
  },
  async del(key: string): Promise<void> {
    const client = getRedis();
    if (!client) return;
    await client.del(key);
  },
};

type WindowDuration = Parameters<typeof Ratelimit.slidingWindow>[1];

export interface LazyRatelimit {
  limit: (identifier: string) => Promise<{
    success: boolean;
    limit: number;
    remaining: number;
    reset: number;
  }>;
}

function createLazyRateLimiter(
  requests: number,
  window: WindowDuration,
  prefix: string
): LazyRatelimit {
  let instance: Ratelimit | null = null;

  return {
    async limit(identifier: string) {
      const client = getRedis();
      if (!client) {
        // Non-production fallback when Redis is not configured
        return {
          success: true,
          limit: requests,
          remaining: requests,
          reset: Date.now() + 60_000,
        };
      }

      if (!instance) {
        instance = new Ratelimit({
          redis: client,
          limiter: Ratelimit.slidingWindow(requests, window),
          prefix,
          analytics: false,
        });
      }

      return instance.limit(identifier);
    },
  };
}

/**
 * Pre-built rate limiters — use these in route handlers and proxy.
 * All use sliding window algorithm.
 */

/** Login attempts: 5 per 15 minutes per IP */
export const loginRateLimit = createLazyRateLimiter(5, "15 m", "rl:login");

/** OTP / password reset: 3 per 10 minutes per identifier */
export const otpRateLimit = createLazyRateLimiter(3, "10 m", "rl:otp");

/** Cart add / checkout begin: 30 per minute per user/IP */
export const checkoutRateLimit = createLazyRateLimiter(30, "1 m", "rl:checkout");

/** Coupon validation: 10 per minute per user */
export const couponRateLimit = createLazyRateLimiter(10, "1 m", "rl:coupon");

/** Scanner submit: 20 per minute per IP */
export const scannerRateLimit = createLazyRateLimiter(20, "1 m", "rl:scanner");

/** Contact / support form: 5 per hour per IP */
export const contactRateLimit = createLazyRateLimiter(5, "1 h", "rl:contact");

/** Story claim: 10 per hour per user */
export const claimRateLimit = createLazyRateLimiter(10, "1 h", "rl:claim");
