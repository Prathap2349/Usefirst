import {
  getSharedCounter,
  getSharedFlag,
  incrementSharedCounter,
  resetRateLimitStore,
  setSharedFlag,
} from '@/lib/security/rateLimit';
import { YOUTUBE_VIDEO_ID_REGEX } from '@/lib/youtube/parseVideoUrl';

export interface YouTubeSearchResultItem {
  videoId: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  thumbnail: string;
  bestMatch: boolean;
}

export type YouTubeSearchResponse =
  | { status: 'ok'; results: YouTubeSearchResultItem[] }
  | { status: 'not_configured' }
  | { status: 'quota_exceeded' }
  | { status: 'error' };

const GENERIC_SEARCH_WORDS = new Set([
  'recipe',
  'recipes',
  'easy',
  'tamil',
  'english',
  'step',
  'by',
  'beginner',
  'friendly',
  'cooking',
  'quick',
  'traditional',
  'indian',
  'in',
  'how',
  'to',
  'make',
  'with',
  'and',
  'for',
  'the',
  'a',
  'an',
]);

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number.parseInt(num, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

export function extractCoreQueryWords(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}\-]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && !GENERIC_SEARCH_WORDS.has(w));
}

export function scoreYouTubeTitle(
  title: string,
  coreWords: string[]
): { score: number; bestMatch: boolean } {
  if (coreWords.length === 0) {
    return { score: 0, bestMatch: false };
  }

  const lowerTitle = title.toLowerCase();
  let matched = 0;
  let lastIdx = -1;
  let inOrder = true;

  for (const word of coreWords) {
    const idx = lowerTitle.indexOf(word);
    if (idx !== -1) {
      matched += 1;
      if (idx < lastIdx) {
        inOrder = false;
      }
      lastIdx = idx;
    } else {
      inOrder = false;
    }
  }

  const allPresent = matched === coreWords.length;
  const score = matched * 10 + (allPresent && inOrder ? 5 : 0);
  return { score, bestMatch: allPresent };
}

export function rankYouTubeResults(
  items: Omit<YouTubeSearchResultItem, 'bestMatch'>[],
  query: string
): YouTubeSearchResultItem[] {
  const coreWords = extractCoreQueryWords(query);
  const scored = items.map((item, idx) => {
    const { score, bestMatch } = scoreYouTubeTitle(item.title, coreWords);
    return { item: { ...item, bestMatch }, score, idx };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.idx - b.idx;
  });

  return scored.map((s) => s.item);
}

/**
 * In-memory 12-hour bounded cache (max 200 entries) & best-effort Pacific Time daily quota tracker.
 * LIMITATION: In serverless deployments (e.g., Vercel Functions), each warm instance
 * keeps its own memory, so cache and daily counts are per-instance rather than global.
 */
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 200;

interface SearchCacheEntry {
  results: YouTubeSearchResultItem[];
  expiresAt: number;
}

const searchCache = new Map<string, SearchCacheEntry>();
const inFlightSearches = new Map<string, Promise<YouTubeSearchResponse>>();

let dailyDatePt = '';
let dailyCount = 0;
let quotaExhaustedDatePt: string | null = null;

function getPacificDateKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function getDailySoftCap(): number {
  const raw = process.env.YOUTUBE_DAILY_SEARCH_CAP?.trim();
  if (!raw) return 80;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 80;
}

function rollDailyCounterIfNeeded(todayPt: string): void {
  if (dailyDatePt !== todayPt) {
    dailyDatePt = todayPt;
    dailyCount = 0;
    if (quotaExhaustedDatePt !== todayPt) {
      quotaExhaustedDatePt = null;
    }
  }
}

export function resetYouTubeSearchState(): void {
  searchCache.clear();
  inFlightSearches.clear();
  dailyDatePt = '';
  dailyCount = 0;
  quotaExhaustedDatePt = null;
  resetRateLimitStore();
}

export function getSearchCacheSize(): number {
  return searchCache.size;
}

export function getNormalizedSearchKey(
  query: string,
  language: 'en' | 'ta'
): string {
  return `${language}:${query.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

function getCachedSearch(key: string): YouTubeSearchResultItem[] | null {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    searchCache.delete(key);
    return null;
  }
  return entry.results;
}

function setCachedSearch(key: string, results: YouTubeSearchResultItem[]): void {
  if (searchCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }
  searchCache.set(key, {
    results,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function getYouTubeApiKey(): string | null {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key || key === 'your_youtube_api_key_here') return null;
  return key;
}

export async function searchYouTubeVideos(params: {
  query: string;
  language: 'en' | 'ta';
}): Promise<YouTubeSearchResponse> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    return { status: 'not_configured' };
  }

  const cacheKey = getNormalizedSearchKey(params.query, params.language);
  const cached = getCachedSearch(cacheKey);
  if (cached) {
    return { status: 'ok', results: cached };
  }

  const existingFlight = inFlightSearches.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  const work = (async (): Promise<YouTubeSearchResponse> => {
    const todayPt = getPacificDateKey();
    rollDailyCounterIfNeeded(todayPt);

    const sharedKey = `yt-daily:${todayPt}`;
    const sharedExhaustedKey = `yt-exhausted:${todayPt}`;
    const [sharedCount, sharedExhausted] = await Promise.all([
      getSharedCounter(sharedKey),
      getSharedFlag(sharedExhaustedKey),
    ]);

    if (
      quotaExhaustedDatePt === todayPt ||
      sharedExhausted ||
      Math.max(dailyCount, sharedCount) >= getDailySoftCap()
    ) {
      return { status: 'quota_exceeded' };
    }

    dailyCount += 1;
    await incrementSharedCounter(sharedKey, 90_000);

    const searchParams = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: '8',
      q: params.query.trim(),
      videoEmbeddable: 'true',
      safeSearch: 'moderate',
      regionCode: 'IN',
      relevanceLanguage: params.language,
      order: 'relevance',
    });

    const endpoint = `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'x-goog-api-key': apiKey,
        },
      });

      if (res.status === 403 || res.status === 400) {
        let reasons: string[] = [];
        let errMessage = '';
        try {
          const errJson = (await res.json()) as {
            error?: {
              message?: string;
              errors?: { reason?: string }[];
            };
          };
          errMessage = (errJson.error?.message ?? '').toLowerCase();
          reasons = (errJson.error?.errors ?? [])
            .map((e) => (e.reason ?? '').toLowerCase())
            .filter(Boolean);
        } catch {
          // Ignore JSON parse errors on error body
        }

        if (
          reasons.some(
            (r) =>
              r === 'quotaexceeded' ||
              r === 'dailylimitexceeded' ||
              r === 'ratelimitexceeded'
          ) ||
          errMessage.includes('quota')
        ) {
          quotaExhaustedDatePt = todayPt;
          await setSharedFlag(sharedExhaustedKey, 90_000);
          return { status: 'quota_exceeded' };
        }

        if (
          reasons.some(
            (r) =>
              r === 'keyinvalid' ||
              r === 'accessnotconfigured' ||
              r === 'iprefererblocked'
          ) ||
          errMessage.includes('api key') ||
          errMessage.includes('not been used')
        ) {
          console.warn(
            '[UseFirst YouTube Search] API key is invalid/restricted or YouTube Data API v3 is not enabled.'
          );
          return { status: 'not_configured' };
        }

        return { status: 'error' };
      }

      if (!res.ok) {
        return { status: 'error' };
      }

      const data = (await res.json()) as {
        items?: {
          id?: { videoId?: unknown };
          snippet?: {
            title?: unknown;
            channelTitle?: unknown;
            publishedAt?: unknown;
          };
        }[];
      };

      const rawItems: Omit<YouTubeSearchResultItem, 'bestMatch'>[] = [];
      for (const entry of data.items ?? []) {
        const videoId = entry.id?.videoId;
        if (typeof videoId !== 'string' || !YOUTUBE_VIDEO_ID_REGEX.test(videoId)) {
          continue;
        }
        const rawTitle =
          typeof entry.snippet?.title === 'string' ? entry.snippet.title : '';
        const channelTitle =
          typeof entry.snippet?.channelTitle === 'string'
            ? decodeHtmlEntities(entry.snippet.channelTitle)
            : '';
        const publishedAt =
          typeof entry.snippet?.publishedAt === 'string'
            ? entry.snippet.publishedAt
            : '';

        rawItems.push({
          videoId,
          title: decodeHtmlEntities(rawTitle).slice(0, 160),
          channelTitle: channelTitle.slice(0, 100),
          publishedAt,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
      }

      const ranked = rankYouTubeResults(rawItems, params.query);
      setCachedSearch(cacheKey, ranked);
      return { status: 'ok', results: ranked };
    } catch {
      return { status: 'error' };
    } finally {
      clearTimeout(timer);
      inFlightSearches.delete(cacheKey);
    }
  })();

  inFlightSearches.set(cacheKey, work);
  return work;
}
