import { NextRequest, NextResponse } from 'next/server';
import { orchestrateRecipeGeneration } from '@/lib/recipes/orchestrator';
import {
  checkRateLimit,
  getClientIp,
  incrementSharedCounter,
} from '@/lib/security/rateLimit';
import { getUserFromRequest } from '@/lib/supabase/server';
import { GenerateRequestSchema } from '@/lib/validator/schema';

const GUEST_DAILY_LIMIT = 40;
const AUTH_DAILY_LIMIT = 100;

export const maxDuration = 25;

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);

    const rateCheck = await checkRateLimit(`gen:${clientIp}`, 15, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          status: 'error',
          accepted: [],
          rejected: [],
          usedFallback: false,
          aiAvailable: false,
          callsMade: 0,
          errorCode: 'RATE_LIMIT_EXCEEDED',
          errorMessage: `Too many requests. Please wait ${rateCheck.retryAfterSeconds ?? 30} seconds and try again.`,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateCheck.retryAfterSeconds ?? 30),
          },
        }
      );
    }

    const user = await getUserFromRequest(request);
    const userId = user?.id ?? null;
    const todayKey = new Date().toISOString().slice(0, 10);
    const dailyKey = userId
      ? `gen-day:user:${userId}:${todayKey}`
      : `gen-day:ip:${clientIp}:${todayKey}`;
    const dailyCap = userId ? AUTH_DAILY_LIMIT : GUEST_DAILY_LIMIT;
    const dailyCount = await incrementSharedCounter(dailyKey, 86_400);
    if (dailyCount > dailyCap) {
      return NextResponse.json(
        {
          status: 'error',
          accepted: [],
          rejected: [],
          usedFallback: false,
          aiAvailable: false,
          callsMade: 0,
          errorCode: 'RATE_LIMIT_EXCEEDED',
          errorMessage: userId
            ? 'Daily recipe generation limit reached for your account. Please try again tomorrow.'
            : 'Daily guest recipe generation limit reached. Sign in for a higher limit or try again tomorrow.',
        },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          status: 'error',
          accepted: [],
          rejected: [],
          usedFallback: false,
          aiAvailable: false,
          callsMade: 0,
          errorCode: 'INVALID_REQUEST_JSON',
          errorMessage: 'Request body must be valid JSON.',
        },
        { status: 400 }
      );
    }

    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          status: 'error',
          accepted: [],
          rejected: [],
          usedFallback: false,
          aiAvailable: false,
          callsMade: 0,
          errorCode: 'INVALID_INPUT',
          errorMessage:
            'Invalid pantry, preferences, or request length. Please check your entries.',
        },
        { status: 400 }
      );
    }

    const result = await orchestrateRecipeGeneration({
      pantry: parsed.data.pantry,
      preferences: parsed.data.preferences,
      freeTextRequest: parsed.data.freeTextRequest,
      uiLanguage:
        parsed.data.uiLanguage ?? parsed.data.preferences.uiLanguage ?? 'en',
      recentRecipeNames: parsed.data.recentRecipeNames,
      ratedRecipes: parsed.data.ratedRecipes,
      lane: parsed.data.lane,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    console.error(
      '[UseFirst API Error]',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return NextResponse.json(
      {
        status: 'error',
        accepted: [],
        rejected: [],
        usedFallback: false,
        aiAvailable: false,
        callsMade: 0,
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'An unexpected error occurred while checking recipes.',
      },
      { status: 500 }
    );
  }
}
