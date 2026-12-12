import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  computeNextConflictVersion,
  parseLaneResponse,
} from '@/lib/recipes/fetchLane';
import {
  checkRateLimit,
  getClientIp,
  getSharedCounter,
  incrementSharedCounter,
  resetRateLimitStore,
} from '@/lib/security/rateLimit';

describe('Phase 2 fixes', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetRateLimitStore();
    process.env = { ...originalEnv };
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('falls back to in-memory rate limiter when Upstash Redis is not configured', async () => {
    for (let i = 0; i < 2; i++) {
      const r = await checkRateLimit('fallback-test', 2, 60_000);
      expect(r.allowed).toBe(true);
    }
    const blocked = await checkRateLimit('fallback-test', 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('prefers platform-provided client IP headers over raw x-forwarded-for', () => {
    const req1 = new Request('http://localhost:3000/api/health', {
      headers: {
        'x-vercel-forwarded-for': '203.0.113.9, 10.0.0.1',
        'x-forwarded-for': '198.51.100.1',
      },
    });
    expect(getClientIp(req1)).toBe('203.0.113.9');

    const req2 = new Request('http://localhost:3000/api/health', {
      headers: {
        'x-real-ip': '192.0.2.5',
        'x-forwarded-for': '198.51.100.1',
      },
    });
    expect(getClientIp(req2)).toBe('192.0.2.5');
  });

  it('increments shared counter in memory fallback when Redis is absent', async () => {
    expect(await getSharedCounter('test-day')).toBe(0);
    expect(await incrementSharedCounter('test-day', 60)).toBe(1);
    expect(await incrementSharedCounter('test-day', 60)).toBe(2);
    expect(await getSharedCounter('test-day')).toBe(2);
  });

  it('computes next conflict version deterministically from cloud version', () => {
    expect(computeNextConflictVersion(1)).toBe(2);
    expect(computeNextConflictVersion(7)).toBe(8);
    expect(computeNextConflictVersion(undefined)).toBe(2);
    expect(computeNextConflictVersion(null)).toBe(2);
  });

  it('parseLaneResponse handles 429, 500, and non-JSON error responses gracefully', async () => {
    const r429 = new Response(
      JSON.stringify({ errorMessage: 'Daily limit reached.' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
    const parsed429 = await parseLaneResponse(r429);
    expect(parsed429).toEqual({
      ok: false,
      status: 429,
      errorMessage: 'Daily limit reached.',
    });

    const r500Html = new Response('<html>502 Bad Gateway</html>', {
      status: 502,
      headers: { 'Content-Type': 'text/html' },
    });
    const parsed500 = await parseLaneResponse(r500Html);
    expect(parsed500.ok).toBe(false);
    if (!parsed500.ok) {
      expect(parsed500.status).toBe(502);
      expect(parsed500.errorMessage).toContain('temporary issue');
    }

    const rOk = new Response(
      JSON.stringify({
        status: 'ok',
        accepted: [],
        rejected: [],
        usedFallback: false,
        aiAvailable: true,
        callsMade: 1,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    const parsedOk = await parseLaneResponse(rOk);
    expect(parsedOk.ok).toBe(true);
  });
});
