import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as searchPost } from '@/app/api/youtube-search/route';
import { resetRateLimitStore } from '@/lib/security/rateLimit';
import {
  buildClientSearchKey,
  readSessionSearchCache,
  writeSessionSearchCache,
} from '@/lib/youtube/clientCache';
import {
  decodeHtmlEntities,
  getSearchCacheSize,
  rankYouTubeResults,
  resetYouTubeSearchState,
  searchYouTubeVideos,
} from '@/lib/youtube/searchService';

const FAKE_YT_KEY = 'AIzaSyFakeSecretKeyForTestsOnly123456';

function makeSearchRequest(body: unknown, ip = '10.1.1.1') {
  return new NextRequest('http://localhost:3000/api/youtube-search', {
    method: 'POST',
    headers: { 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

describe('/api/youtube-search route & searchService', () => {
  const prevKey = process.env.YOUTUBE_API_KEY;
  const prevCap = process.env.YOUTUBE_DAILY_SEARCH_CAP;

  beforeEach(() => {
    resetYouTubeSearchState();
    resetRateLimitStore();
    vi.restoreAllMocks();
    delete process.env.YOUTUBE_API_KEY;
    delete process.env.YOUTUBE_DAILY_SEARCH_CAP;
  });

  afterEach(() => {
    if (prevKey !== undefined) process.env.YOUTUBE_API_KEY = prevKey;
    else delete process.env.YOUTUBE_API_KEY;
    if (prevCap !== undefined) process.env.YOUTUBE_DAILY_SEARCH_CAP = prevCap;
    else delete process.env.YOUTUBE_DAILY_SEARCH_CAP;
  });

  it('rejects short, overly long, and control-character queries with 400', async () => {
    expect((await searchPost(makeSearchRequest({ query: 'ab', language: 'en' }))).status).toBe(400);
    expect(
      (await searchPost(makeSearchRequest({ query: 'a'.repeat(121), language: 'en' }))).status
    ).toBe(400);
    expect(
      (await searchPost(makeSearchRequest({ query: 'mutton\u0007soup', language: 'en' }))).status
    ).toBe(400);
  });

  it('returns not_configured when YOUTUBE_API_KEY is missing', async () => {
    const res = await searchPost(
      makeSearchRequest({ query: 'mutton soup', language: 'en' })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'not_configured' });
  });

  it('maps Google search.list response, decodes entities, filters invalid IDs, and never leaks API key', async () => {
    process.env.YOUTUBE_API_KEY = FAKE_YT_KEY;

    const mockFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: { videoId: 'bad_id' },
            snippet: { title: 'Invalid ID item', channelTitle: 'X' },
          },
          {
            id: { videoId: 'dQw4w9WgXcQ' },
            snippet: {
              title: 'Chef&#39;s Pepper &amp; &quot;Mutton Soup&quot;',
              channelTitle: 'Madras Kitchen',
              publishedAt: '2026-01-01T00:00:00Z',
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const res = await searchPost(
      makeSearchRequest({ query: 'mutton soup recipe', language: 'en' })
    );
    const text = await res.text();
    expect(text).not.toContain(FAKE_YT_KEY);

    const json = JSON.parse(text);
    expect(json.status).toBe('ok');
    expect(json.results).toHaveLength(1);
    expect(json.results[0]).toEqual({
      videoId: 'dQw4w9WgXcQ',
      title: `Chef's Pepper & "Mutton Soup"`,
      channelTitle: 'Madras Kitchen',
      publishedAt: '2026-01-01T00:00:00Z',
      thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      bestMatch: true,
    });
  });

  it('maps quotaExceeded (403), invalid key (403), and timeout/network error safely without leaking key', async () => {
    process.env.YOUTUBE_API_KEY = FAKE_YT_KEY;

    // 1. quotaExceeded
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({
          error: { errors: [{ reason: 'quotaExceeded' }] },
        }),
      })
    );
    const quotaRes = await searchYouTubeVideos({
      query: 'mutton soup',
      language: 'en',
    });
    expect(quotaRes).toEqual({ status: 'quota_exceeded' });

    // Reset sticky quota for next sub-case
    resetYouTubeSearchState();

    // 2. keyInvalid
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({
          error: { errors: [{ reason: 'keyInvalid' }] },
        }),
      })
    );
    const invalidRes = await searchYouTubeVideos({
      query: 'curd rice',
      language: 'en',
    });
    expect(invalidRes).toEqual({ status: 'not_configured' });
    expect(warnSpy).toHaveBeenCalled();
    expect(warnSpy.mock.calls[0][0]).not.toContain(FAKE_YT_KEY);

    // 3. Timeout / network error
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error(`Network error for ${FAKE_YT_KEY}`))
    );
    const errRes = await searchYouTubeVideos({
      query: 'dal tadka',
      language: 'en',
    });
    expect(errRes).toEqual({ status: 'error' });
  });
});

describe('Quota protection — cache hit, daily cap, in-flight dedupe, eviction', () => {
  const prevKey = process.env.YOUTUBE_API_KEY;
  const prevCap = process.env.YOUTUBE_DAILY_SEARCH_CAP;

  beforeEach(() => {
    resetYouTubeSearchState();
    vi.restoreAllMocks();
    process.env.YOUTUBE_API_KEY = FAKE_YT_KEY;
  });

  afterEach(() => {
    if (prevKey !== undefined) process.env.YOUTUBE_API_KEY = prevKey;
    else delete process.env.YOUTUBE_API_KEY;
    if (prevCap !== undefined) process.env.YOUTUBE_DAILY_SEARCH_CAP = prevCap;
    else delete process.env.YOUTUBE_DAILY_SEARCH_CAP;
  });

  it('uses 12h cache on repeat query and dedupes concurrent in-flight requests', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: { videoId: 'AAAAAAAAAAA' },
            snippet: { title: 'Aloo Palak Recipe', channelTitle: 'Chef' },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    // Concurrent identical requests -> single Google call
    const [r1, r2] = await Promise.all([
      searchYouTubeVideos({ query: 'Aloo   Palak', language: 'en' }),
      searchYouTubeVideos({ query: 'aloo palak', language: 'en' }),
    ]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(r1.status).toBe('ok');
    expect(r2.status).toBe('ok');

    // Subsequent hit -> still 1 Google call
    await searchYouTubeVideos({ query: 'aloo palak', language: 'en' });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('stops calling Google once YOUTUBE_DAILY_SEARCH_CAP is reached', async () => {
    process.env.YOUTUBE_DAILY_SEARCH_CAP = '2';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [] }),
    });
    vi.stubGlobal('fetch', mockFetch);

    await searchYouTubeVideos({ query: 'dish one', language: 'en' });
    await searchYouTubeVideos({ query: 'dish two', language: 'en' });
    const third = await searchYouTubeVideos({ query: 'dish three', language: 'en' });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(third).toEqual({ status: 'quota_exceeded' });
  });

  it('bounds cache size to 200 entries by evicting oldest', async () => {
    process.env.YOUTUBE_DAILY_SEARCH_CAP = '500';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ items: [] }),
      })
    );

    for (let i = 0; i < 205; i++) {
      await searchYouTubeVideos({ query: `unique recipe ${i}`, language: 'en' });
    }
    expect(getSearchCacheSize()).toBeLessThanOrEqual(200);
  });
});

describe('Ranking & Tamil titles', () => {
  it('ignores generic words and sets bestMatch only when all core words appear, including Tamil', () => {
    const ranked = rankYouTubeResults(
      [
        {
          videoId: '11111111111',
          title: 'Easy Potato Soup Recipe',
          channelTitle: 'C1',
          publishedAt: '',
          thumbnail: '',
        },
        {
          videoId: '22222222222',
          title: 'Mutton Pepper Soup | ஆட்டுக்கறி சூப்',
          channelTitle: 'C2',
          publishedAt: '',
          thumbnail: '',
        },
      ],
      'easy mutton soup recipe Tamil'
    );

    expect(ranked[0].videoId).toBe('22222222222');
    expect(ranked[0].bestMatch).toBe(true);
    expect(ranked[1].bestMatch).toBe(false);

    const tamilRanked = rankYouTubeResults(
      [
        {
          videoId: '33333333333',
          title: 'தக்காளி சாதம் செய்வது எப்படி',
          channelTitle: 'Tamil Kitchen',
          publishedAt: '',
          thumbnail: '',
        },
      ],
      'தக்காளி சாதம் recipe'
    );
    expect(tamilRanked[0].bestMatch).toBe(true);
    expect(decodeHtmlEntities('A &amp; B &#39;C&#39;')).toBe("A & B 'C'");
  });
});

describe('Client sessionStorage cache helper', () => {
  it('builds normalized key and respects 30-minute expiry', () => {
    expect(buildClientSearchKey('  Tomato   Rice ', 'ta')).toBe(
      'ta:tomato rice'
    );

    // Mock window.sessionStorage for Node test environment
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });

    const sample = [
      {
        videoId: 'dQw4w9WgXcQ',
        title: 'Tomato Rice',
        channelTitle: 'Chef',
        publishedAt: '',
        thumbnail: '',
        bestMatch: true,
      },
    ];

    writeSessionSearchCache('Tomato Rice', 'en', sample, 1000);
    expect(readSessionSearchCache('tomato rice', 'en', 1000 + 60_000)).toEqual(
      sample
    );
    // Expired after 31 minutes
    expect(
      readSessionSearchCache('tomato rice', 'en', 1000 + 31 * 60_000)
    ).toBeNull();

    vi.unstubAllGlobals();
  });
});
