import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import {
  buildWatchUrl,
  YOUTUBE_VIDEO_ID_REGEX,
} from '@/lib/youtube/parseVideoUrl';

export type YouTubeOEmbedStatus =
  | 'ok'
  | 'unavailable'
  | 'not_embeddable'
  | 'error';

export interface YouTubeOEmbedResponse {
  status: YouTubeOEmbedStatus;
  title?: string;
  author?: string;
}

const RequestSchema = z.object({
  videoId: z.string().regex(YOUTUBE_VIDEO_ID_REGEX),
});

interface CacheEntry {
  value: YouTubeOEmbedResponse;
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const oembedCache = new Map<string, CacheEntry>();

export function resetOEmbedCache(): void {
  oembedCache.clear();
}

function getCached(videoId: string): YouTubeOEmbedResponse | null {
  const entry = oembedCache.get(videoId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    oembedCache.delete(videoId);
    return null;
  }
  return entry.value;
}

function setCached(videoId: string, value: YouTubeOEmbedResponse): void {
  if (oembedCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = oembedCache.keys().next().value;
    if (oldestKey) oembedCache.delete(oldestKey);
  }
  oembedCache.set(videoId, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);

  const rateCheck = await checkRateLimit(`oembed:${clientIp}`, 30, 60_000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeOEmbedResponse,
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeOEmbedResponse,
      { status: 400 }
    );
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeOEmbedResponse,
      { status: 400 }
    );
  }

  const { videoId } = parsed.data;
  const cached = getCached(videoId);
  if (cached) {
    return NextResponse.json(cached, { status: 200 });
  }

  // Fixed YouTube oEmbed endpoint; user never controls host or path (no SSRF).
  const watchUrl = buildWatchUrl(videoId);
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(oembedUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    // YouTube oEmbed status mappings:
    // - 200: video exists and is embeddable -> 'ok'
    // - 404 or 400: video deleted, private, or invalid -> 'unavailable'
    // - 401 or 403: embedding disabled by owner -> 'not_embeddable'
    // - Any other status -> 'error'
    if (res.status === 200) {
      const data = (await res.json()) as {
        title?: unknown;
        author_name?: unknown;
      };
      const result: YouTubeOEmbedResponse = {
        status: 'ok',
        title: typeof data.title === 'string' ? data.title.slice(0, 160) : undefined,
        author:
          typeof data.author_name === 'string'
            ? data.author_name.slice(0, 100)
            : undefined,
      };
      setCached(videoId, result);
      return NextResponse.json(result, { status: 200 });
    }

    if (res.status === 404 || res.status === 400) {
      const result: YouTubeOEmbedResponse = { status: 'unavailable' };
      setCached(videoId, result);
      return NextResponse.json(result, { status: 200 });
    }

    if (res.status === 401 || res.status === 403) {
      const result: YouTubeOEmbedResponse = { status: 'not_embeddable' };
      setCached(videoId, result);
      return NextResponse.json(result, { status: 200 });
    }

    return NextResponse.json(
      { status: 'error' } satisfies YouTubeOEmbedResponse,
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { status: 'error' } satisfies YouTubeOEmbedResponse,
      { status: 200 }
    );
  } finally {
    clearTimeout(timer);
  }
}
