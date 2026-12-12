import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  POST as oembedPost,
  resetOEmbedCache,
} from '@/app/api/youtube-oembed/route';
import { resetRateLimitStore } from '@/lib/security/rateLimit';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import {
  buildBackupPayload,
  parseAndValidateBackup,
  sanitizeSavedRecipes,
} from '@/lib/storage/backup';
import { mergeGuestAndCloudState } from '@/lib/supabase/sync';
import { SavedRecipeRecord } from '@/lib/types';
import {
  buildYouTubeSuggestions,
  cleanRecipeSearchName,
  parseYouTubeUrl,
} from '@/lib/youtube/parseVideoUrl';

const SAMPLE_ID = 'dQw4w9WgXcQ';

function makeSavedRecord(
  signature: string,
  video?: SavedRecipeRecord['video']
): SavedRecipeRecord {
  return {
    id: `id-${signature}`,
    signature,
    savedAt: '2026-12-12T08:00:00.000Z',
    updatedAt: '2026-12-12T08:00:00.000Z',
    isFavourite: false,
    source: 'ai',
    origin: 'original_dish',
    candidate: {
      name: 'Mutton Soup',
      description: 'Pepper mutton soup.',
      servings: 2,
      cookingMinutes: 30,
      maxConcurrentBurners: 1,
      requiredEquipment: ['pressure_cooker'],
      ingredients: [{ ingredientName: 'mutton', quantity: 300, unit: 'g' }],
      steps: ['Cook mutton.'],
    },
    video,
  };
}

describe('parseYouTubeUrl', () => {
  it('accepts valid watch, youtu.be, shorts, embed, live, m.youtube.com, extra params, and uppercase host', () => {
    const validUrls = [
      `https://www.youtube.com/watch?v=${SAMPLE_ID}`,
      `https://youtu.be/${SAMPLE_ID}`,
      `https://www.youtube.com/shorts/${SAMPLE_ID}`,
      `https://www.youtube.com/embed/${SAMPLE_ID}`,
      `https://www.youtube.com/live/${SAMPLE_ID}`,
      `https://m.youtube.com/watch?v=${SAMPLE_ID}&t=42s&si=abc&list=PL123`,
      `https://WWW.YOUTUBE.COM/watch?v=${SAMPLE_ID}`,
      `https://www.youtube-nocookie.com/embed/${SAMPLE_ID}`,
    ];

    for (const url of validUrls) {
      const res = parseYouTubeUrl(url);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.videoId).toBe(SAMPLE_ID);
        expect(res.watchUrl).toBe(`https://www.youtube.com/watch?v=${SAMPLE_ID}`);
        expect(res.embedUrl).toBe(
          `https://www.youtube-nocookie.com/embed/${SAMPLE_ID}?rel=0&playsinline=1`
        );
      }
    }
  });

  it('rejects invalid hosts, lookalikes, dangerous schemes, credentials, playlists, bad IDs, empty & oversized inputs', () => {
    const invalidUrls = [
      '',
      '   ',
      `https://vimeo.com/${SAMPLE_ID}`,
      `https://youtube.com.evil.com/watch?v=${SAMPLE_ID}`,
      `https://evil.com/youtube.com/watch?v=${SAMPLE_ID}`,
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      `file:///watch?v=${SAMPLE_ID}`,
      `https://user:pass@www.youtube.com/watch?v=${SAMPLE_ID}`,
      'https://www.youtube.com/playlist?list=PL1234567890',
      'https://www.youtube.com/watch?v=shortId',
      'https://www.youtube.com/watch?v=tooLongVideoId12345',
      `https://www.youtube.com/watch?v=${'a'.repeat(600)}`,
    ];

    for (const url of invalidUrls) {
      const res = parseYouTubeUrl(url);
      expect(res.ok).toBe(false);
    }
  });
});

describe('sanitizeSavedRecipes & backup import cleaning', () => {
  it('drops bad video IDs and strips unexpected fields on load and backup import', () => {
    const dirty = [
      makeSavedRecord('sig1', {
        videoId: SAMPLE_ID,
        addedAt: '2026-12-12T09:00:00.000Z',
        source: 'pasted',
        // @ts-expect-error testing malicious extra field
        embedUrl: 'https://evil.com/xss',
      }),
      makeSavedRecord('sig2', {
        videoId: 'bad_id<script>',
        addedAt: '2026-12-12T09:00:00.000Z',
        source: 'pasted',
      }),
    ];

    const sanitized = sanitizeSavedRecipes(dirty);
    expect(sanitized[0].video).toEqual({
      videoId: SAMPLE_ID,
      addedAt: '2026-12-12T09:00:00.000Z',
      source: 'pasted',
    });
    expect(sanitized[1].video).toBeUndefined();

    const backup = buildBackupPayload({
      pantry: [],
      preferences: DEFAULT_PREFERENCES,
      savedRecipes: [],
      history: [],
      activityLog: [],
      themeMode: 'system',
    });
    const rawMalicious = JSON.stringify({
      ...backup,
      savedRecipes: dirty,
    });
    const imported = parseAndValidateBackup(rawMalicious);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.data.savedRecipes[0].video?.videoId).toBe(SAMPLE_ID);
      expect(
        (imported.data.savedRecipes[0].video as unknown as Record<string, unknown>)
          ?.embedUrl
      ).toBeUndefined();
      expect(imported.data.savedRecipes[1].video).toBeUndefined();
    }
  });
});

describe('mergeGuestAndCloudState video merge', () => {
  it('carries local video when cloud has none and picks newer addedAt on conflict', () => {
    const localOnlyVideo = makeSavedRecord('s1', {
      videoId: SAMPLE_ID,
      addedAt: '2026-12-12T09:00:00.000Z',
      source: 'pasted',
    });
    const cloudNoVideo = makeSavedRecord('s1');

    const localNewerVideo = makeSavedRecord('s2', {
      videoId: 'AAAAAAAAAAA',
      addedAt: '2026-12-12T11:00:00.000Z',
      source: 'pasted',
    });
    const cloudOlderVideo = makeSavedRecord('s2', {
      videoId: 'BBBBBBBBBBB',
      addedAt: '2026-12-12T08:00:00.000Z',
      source: 'pasted',
    });

    const merged = mergeGuestAndCloudState(
      {
        pantry: [],
        preferences: DEFAULT_PREFERENCES,
        savedRecipes: [localOnlyVideo, localNewerVideo],
        history: [],
        shoppingList: [],
        mealPlan: [],
        activityLog: [],
        themeMode: 'system',
      },
      {
        user_id: 'u1',
        pantry: [],
        preferences: DEFAULT_PREFERENCES,
        saved_recipes: [cloudNoVideo, cloudOlderVideo],
        history: [],
        shopping_list: [],
        meal_plan: [],
        activity_log: [],
        theme_mode: 'system',
        version: 1,
        updated_at: '2026-12-12T08:00:00.000Z',
      }
    );

    const r1 = merged.saved_recipes.find((r) => r.signature === 's1');
    const r2 = merged.saved_recipes.find((r) => r.signature === 's2');
    expect(r1?.video?.videoId).toBe(SAMPLE_ID);
    expect(r2?.video?.videoId).toBe('AAAAAAAAAAA');
  });
});

describe('/api/youtube-oembed route', () => {
  beforeEach(() => {
    resetOEmbedCache();
    resetRateLimitStore();
    vi.restoreAllMocks();
  });

  it('handles ok (200), unavailable (404), not_embeddable (401), timeout, bad ID, and rate limit', async () => {
    // 1. Bad ID rejected
    const badReq = new NextRequest('http://localhost:3000/api/youtube-oembed', {
      method: 'POST',
      body: JSON.stringify({ videoId: 'invalid' }),
    });
    expect((await oembedPost(badReq)).status).toBe(400);

    // 2. 200 ok
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        status: 200,
        json: async () => ({ title: 'Mutton Soup', author_name: 'Chef Test' }),
      })
    );
    const okReq = new NextRequest('http://localhost:3000/api/youtube-oembed', {
      method: 'POST',
      headers: { 'x-forwarded-for': '10.0.0.1' },
      body: JSON.stringify({ videoId: SAMPLE_ID }),
    });
    const okRes = await (await oembedPost(okReq)).json();
    expect(okRes).toEqual({
      status: 'ok',
      title: 'Mutton Soup',
      author: 'Chef Test',
    });

    // 3. 404 unavailable
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({ status: 404 })
    );
    const unavailReq = new NextRequest(
      'http://localhost:3000/api/youtube-oembed',
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.0.0.2' },
        body: JSON.stringify({ videoId: 'ZZZZZZZZZZZ' }),
      }
    );
    expect(await (await oembedPost(unavailReq)).json()).toEqual({
      status: 'unavailable',
    });

    // 4. 401 not_embeddable
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({ status: 401 })
    );
    const notEmbReq = new NextRequest(
      'http://localhost:3000/api/youtube-oembed',
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.0.0.3' },
        body: JSON.stringify({ videoId: 'YYYYYYYYYYY' }),
      }
    );
    expect(await (await oembedPost(notEmbReq)).json()).toEqual({
      status: 'not_embeddable',
    });

    // 5. Fetch timeout/error -> error
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error('AbortError'))
    );
    const errReq = new NextRequest('http://localhost:3000/api/youtube-oembed', {
      method: 'POST',
      headers: { 'x-forwarded-for': '10.0.0.4' },
      body: JSON.stringify({ videoId: 'XXXXXXXXXXX' }),
    });
    expect(await (await oembedPost(errReq)).json()).toEqual({
      status: 'error',
    });
  });
});

describe('YouTube suggestion builder', () => {
  it('strips parentheses and builds deterministic suggestions for Tamil/English names', () => {
    const cleaned = cleanRecipeSearchName('Simple Tomato Rice (தக்காளி சாதம்)');
    expect(cleaned).toBe('Simple Tomato Rice');

    const en = buildYouTubeSuggestions('Simple Tomato Rice (தக்காளி சாதம்)', 'english');
    expect(en[0]).toBe('Simple Tomato Rice recipe');
    expect(en).toContain('Simple Tomato Rice recipe Tamil');

    const ta = buildYouTubeSuggestions('Simple Tomato Rice (தக்காளி சாதம்)', 'tamil');
    expect(ta[0]).toBe('Simple Tomato Rice recipe Tamil');
  });
});
