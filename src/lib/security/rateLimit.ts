import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

/**
 * Pluggable sliding-window rate limiter & shared counter store.
 * Uses Upstash Redis when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * are configured, and falls back to an in-memory store for local/guest usage.
 */

interface RateRecord {
  timestamps: number[];
}

interface DailyCounterEntry {
  count: number;
  expiresAt: number;
}

interface FlagEntry {
  expiresAt: number;
}

const ipRecords = new Map<string, RateRecord>();
const memoryDailyCounters = new Map<string, DailyCounterEntry>();
const memoryFlags = new Map<string, FlagEntry>();
const upstashLimiters = new Map<string, Ratelimit>();

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;

let cachedRedis: Redis | null | undefined;
let loggedMissingRedisProdWarning = false;

export function getRedisClient(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    cachedRedis = null;
    return null;
  }
  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

function getUpstashLimiter(maxRequests: number, windowMs: number): Ratelimit | null {
  const redis = getRedisClient();
  if (!redis) return null;
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const key = `${maxRequests}:${windowSec}`;
  let limiter = upstashLimiters.get(key);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxRequests, `${windowSec} s`),
      prefix: 'usefirst:rl',
    });
    upstashLimiters.set(key, limiter);
  }
  return limiter;
}

/**
 * Extracts the client IP, preferring platform-provided x-vercel-forwarded-for,
 * then x-real-ip. Only trusts cf-connecting-ip and x-forwarded-for when
 * TRUST_PROXY_HEADERS=true is explicitly set.
 */
export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const first = vercelForwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  if (process.env.TRUST_PROXY_HEADERS?.trim() === 'true') {
    const cfIp = request.headers.get('cf-connecting-ip')?.trim();
    if (cfIp) return cfIp;

    const forwardedFor = request.headers.get('x-forwarded-for');
    if (forwardedFor) {
      const first = forwardedFor.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return 'local-client';
}

function checkInMemoryRateLimit(
  clientKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds?: number } {
  const now = Date.now();
  const record = ipRecords.get(clientKey) ?? { timestamps: [] };

  record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);

  if (record.timestamps.length >= maxRequests) {
    const oldest = record.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000)
    );
    ipRecords.set(clientKey, record);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  record.timestamps.push(now);
  ipRecords.set(clientKey, record);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - record.timestamps.length),
  };
}

export async function checkRateLimit(
  clientKey: string,
  maxRequests: number = MAX_REQUESTS_PER_WINDOW,
  windowMs: number = WINDOW_MS
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds?: number }> {
  const limiter = getUpstashLimiter(maxRequests, windowMs);
  if (limiter) {
    try {
      const res = await limiter.limit(clientKey);
      if (!res.success) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((res.reset - Date.now()) / 1000)
        );
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, res.remaining),
      };
    } catch (err) {
      console.warn(
        '[UseFirst RateLimit] Upstash Redis unavailable; falling back to in-memory limiter.',
        err instanceof Error ? err.message : ''
      );
    }
  }

  if (process.env.NODE_ENV === 'production') {
    if (!loggedMissingRedisProdWarning) {
      loggedMissingRedisProdWarning = true;
      console.warn(
        '[UseFirst RateLimit] Upstash Redis is not configured in production; distributed rate limiting is disabled and stricter in-memory limits are active.'
      );
    }
    const stricterMax = Math.max(1, Math.floor(maxRequests / 2));
    return checkInMemoryRateLimit(clientKey, stricterMax, windowMs);
  }

  return checkInMemoryRateLimit(clientKey, maxRequests, windowMs);
}

export async function getSharedCounter(key: string): Promise<number> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const val = await redis.get<number>(`usefirst:cnt:${key}`);
      return typeof val === 'number' && Number.isFinite(val) ? val : 0;
    } catch {
      // Fall back to in-memory
    }
  }
  const entry = memoryDailyCounters.get(key);
  if (!entry || Date.now() > entry.expiresAt) {
    memoryDailyCounters.delete(key);
    return 0;
  }
  return entry.count;
}

export async function incrementSharedCounter(
  key: string,
  ttlSeconds: number = 86_400
): Promise<number> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const redisKey = `usefirst:cnt:${key}`;
      const next = await redis.incr(redisKey);
      if (next === 1) {
        await redis.expire(redisKey, ttlSeconds);
      }
      return next;
    } catch {
      // Fall back to in-memory
    }
  }
  const now = Date.now();
  const existing = memoryDailyCounters.get(key);
  if (!existing || now > existing.expiresAt) {
    memoryDailyCounters.set(key, {
      count: 1,
      expiresAt: now + ttlSeconds * 1000,
    });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

export async function getSharedFlag(key: string): Promise<boolean> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const val = await redis.get<string>(`usefirst:flg:${key}`);
      return Boolean(val);
    } catch {
      // Fall back to in-memory
    }
  }
  const entry = memoryFlags.get(key);
  if (!entry || Date.now() > entry.expiresAt) {
    memoryFlags.delete(key);
    return false;
  }
  return true;
}

export async function setSharedFlag(
  key: string,
  ttlSeconds: number = 86_400
): Promise<void> {
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`usefirst:flg:${key}`, '1', { ex: ttlSeconds });
    } catch {
      // Fall back to in-memory
    }
  }
  memoryFlags.set(key, { expiresAt: Date.now() + ttlSeconds * 1000 });
}

export function resetRateLimitStore(): void {
  ipRecords.clear();
  memoryDailyCounters.clear();
  memoryFlags.clear();
  upstashLimiters.clear();
  cachedRedis = undefined;
  loggedMissingRedisProdWarning = false;
}
