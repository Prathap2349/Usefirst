import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import {
  searchYouTubeVideos,
  YouTubeSearchResponse,
} from '@/lib/youtube/searchService';

const HAS_CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

const SearchRequestSchema = z.object({
  query: z
    .string()
    .transform((s) => s.trim())
    .refine((s) => s.length >= 3 && s.length <= 120, {
      message: 'Query must be between 3 and 120 characters.',
    })
    .refine((s) => !HAS_CONTROL_CHARS.test(s), {
      message: 'Query contains invalid control characters.',
    }),
  language: z.enum(['en', 'ta']),
});

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);

  const rateCheck = await checkRateLimit(`yt-search:${clientIp}`, 6, 60_000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeSearchResponse,
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeSearchResponse,
      { status: 400 }
    );
  }

  const parsed = SearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeSearchResponse,
      { status: 400 }
    );
  }

  const result = await searchYouTubeVideos({
    query: parsed.data.query,
    language: parsed.data.language,
  });

  return NextResponse.json(result, { status: 200 });
}
