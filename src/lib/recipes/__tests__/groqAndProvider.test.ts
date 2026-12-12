import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as healthGet } from '@/app/api/health/route';
import {
  callAiJsonWithFailover,
  generateAiCandidates,
  parseAiProviderOrder,
} from '@/lib/recipes/aiProvider';
import {
  callGroqJson,
  getConfiguredGroqModel,
  isGroqConfigured,
  resetGroqCooldownForTests,
} from '@/lib/recipes/groq';
import { orchestrateRecipeGeneration } from '@/lib/recipes/orchestrator';
import { generateRequestedDish } from '@/lib/recipes/requestedDish';
import { CookingPreferences, PantryItem } from '@/lib/types';

const BASE_PANTRY: PantryItem[] = [
  { ingredientId: 'potato', quantity: 3, unit: 'piece', priority: 'Today' },
  { ingredientId: 'tomato', quantity: 3, unit: 'piece', priority: 'Soon' },
  { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'garlic', quantity: 4, unit: 'piece', priority: 'Normal' },
];

const VEG_PREFS: CookingPreferences = {
  diet: 'vegetarian',
  allergies: ['peanut'],
  excludedIngredientIds: [],
  maxCookingMinutes: 35,
  availableBurners: 2,
  assumeStaples: true,
};

const VALID_PANTRY_PAYLOAD = {
  recipes: [
    {
      name: 'Jeera Aloo Skillet',
      nameTa: 'சீரக உருளை',
      description: 'Quick potato and tomato home-style stir-fry.',
      servings: 2,
      cookingMinutes: 20,
      maxConcurrentBurners: 1,
      requiredEquipment: ['pan'],
      ingredients: [
        { ingredientName: 'potato', quantity: 2, unit: 'piece' },
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      ],
      steps: ['Heat oil in a pan.', 'Cook potato, onion, and tomato until tender.'],
    },
  ],
};

const FAKE_GROQ_KEY = 'gsk_fake_test_key_do_not_leak_98765';

describe('Groq client (src/lib/recipes/groq.ts)', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetGroqCooldownForTests();
    process.env = { ...originalEnv };
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns API_KEY_MISSING when GROQ_API_KEY is unset or placeholder', async () => {
    expect(isGroqConfigured()).toBe(false);
    const res1 = await callGroqJson({ prompt: 'test' });
    expect(res1.ok).toBe(false);
    expect(res1.errorCode).toBe('API_KEY_MISSING');

    process.env.GROQ_API_KEY = 'your_groq_api_key_here';
    expect(isGroqConfigured()).toBe(false);
  });

  it('defaults GROQ_MODEL to openai/gpt-oss-20b', () => {
    expect(getConfiguredGroqModel()).toBe('openai/gpt-oss-20b');
    process.env.GROQ_MODEL = 'openai/gpt-oss-120b';
    expect(getConfiguredGroqModel()).toBe('openai/gpt-oss-120b');
  });

  it('accepts valid JSON and strips markdown code fences', async () => {
    process.env.GROQ_API_KEY = FAKE_GROQ_KEY;
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '```json\n' + JSON.stringify(VALID_PANTRY_PAYLOAD) + '\n```',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await callGroqJson({ prompt: 'make potato curry' });
    expect(res.ok).toBe(true);
    expect(res.parsedJson).toEqual(VALID_PANTRY_PAYLOAD);
  });

  it('returns INVALID_JSON for truncated or malformed JSON', async () => {
    process.env.GROQ_API_KEY = FAKE_GROQ_KEY;
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"recipes": [{"name": "Broken' } }],
        }),
        { status: 200 }
      )
    );

    const res = await callGroqJson({ prompt: 'make potato curry' });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('INVALID_JSON');
  });

  it('handles HTTP 429 by setting in-memory cooldown and returning QUOTA_EXCEEDED without looping', async () => {
    process.env.GROQ_API_KEY = FAKE_GROQ_KEY;
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'rate limit' } }), {
        status: 429,
        headers: { 'retry-after': '120' },
      })
    );
    global.fetch = fetchMock;

    const first = await callGroqJson({ prompt: 'test' });
    expect(first.ok).toBe(false);
    expect(first.errorCode).toBe('QUOTA_EXCEEDED');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Second call during cooldown should NOT call fetch at all
    const second = await callGroqJson({ prompt: 'test' });
    expect(second.ok).toBe(false);
    expect(second.errorCode).toBe('QUOTA_EXCEEDED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('handles request timeout via AbortError and never leaks the API key', async () => {
    process.env.GROQ_API_KEY = FAKE_GROQ_KEY;
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const abortErr = new Error(`Aborted with ${FAKE_GROQ_KEY}`);
    abortErr.name = 'AbortError';
    global.fetch = vi.fn().mockRejectedValue(abortErr);

    const res = await callGroqJson({ prompt: 'test', timeoutMs: 50 });
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('TIMEOUT');
    expect(JSON.stringify(res)).not.toContain(FAKE_GROQ_KEY);
    expect(errSpy.mock.calls.flat().join(' ')).not.toContain(FAKE_GROQ_KEY);
    expect(warnSpy.mock.calls.flat().join(' ')).not.toContain(FAKE_GROQ_KEY);
  });

  it('never leaks GROQ_API_KEY on network or auth errors', async () => {
    process.env.GROQ_API_KEY = FAKE_GROQ_KEY;
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    global.fetch = vi.fn().mockResolvedValue(
      new Response(`Unauthorized ${FAKE_GROQ_KEY}`, { status: 401 })
    );
    const authRes = await callGroqJson({ prompt: 'test' });
    expect(authRes.ok).toBe(false);
    expect(JSON.stringify(authRes)).not.toContain(FAKE_GROQ_KEY);

    global.fetch = vi.fn().mockRejectedValue(new Error(`ECONNREFUSED ${FAKE_GROQ_KEY}`));
    const netRes = await callGroqJson({ prompt: 'test' });
    expect(netRes.ok).toBe(false);
    expect(netRes.errorCode).toBe('NETWORK_ERROR');
    expect(JSON.stringify(netRes)).not.toContain(FAKE_GROQ_KEY);

    const allLogs = [
      ...errSpy.mock.calls.flat(),
      ...warnSpy.mock.calls.flat(),
    ].join(' ');
    expect(allLogs).not.toContain(FAKE_GROQ_KEY);
  });
});

describe('AI provider failover (src/lib/recipes/aiProvider.ts)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.AI_PROVIDER_ORDER;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('parses AI_PROVIDER_ORDER safely and ignores unknown providers', () => {
    expect(parseAiProviderOrder(undefined)).toEqual(['gemini', 'groq']);
    expect(parseAiProviderOrder('groq, unknown, gemini, groq')).toEqual([
      'groq',
      'gemini',
    ]);
    expect(parseAiProviderOrder('invalid_only')).toEqual(['gemini', 'groq']);
  });

  it('does not call Groq when Gemini succeeds', async () => {
    const geminiMock = vi.fn().mockResolvedValue({
      ok: true,
      candidates: VALID_PANTRY_PAYLOAD.recipes,
    });
    const groqMock = vi.fn();

    const res = await generateAiCandidates({
      pantry: BASE_PANTRY,
      preferences: VEG_PREFS,
      freeTextRequest: '',
      count: 3,
      geminiGenerator: geminiMock,
      groqCaller: groqMock,
    });

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('gemini');
    expect(geminiMock).toHaveBeenCalledTimes(1);
    expect(groqMock).not.toHaveBeenCalled();
  });

  it('fails over to Groq when Gemini hits QUOTA_EXCEEDED', async () => {
    const geminiMock = vi.fn().mockResolvedValue({
      ok: false,
      candidates: [],
      errorCode: 'QUOTA_EXCEEDED',
      errorMessage: 'Gemini quota exceeded',
    });
    const groqMock = vi.fn().mockResolvedValue({
      ok: true,
      parsedJson: VALID_PANTRY_PAYLOAD,
    });

    const res = await generateAiCandidates({
      pantry: BASE_PANTRY,
      preferences: VEG_PREFS,
      freeTextRequest: '',
      count: 3,
      geminiGenerator: geminiMock,
      groqCaller: groqMock,
    });

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('groq');
    expect(geminiMock).toHaveBeenCalledTimes(1);
    expect(groqMock).toHaveBeenCalledTimes(1);
  });

  it('Lane A callAiJsonWithFailover fails over to Groq when Gemini returns API_KEY_MISSING', async () => {
    const geminiCaller = vi.fn().mockResolvedValue({
      ok: false,
      errorCode: 'API_KEY_MISSING',
    });
    const groqCaller = vi.fn().mockResolvedValue({
      ok: true,
      parsedJson: { name: 'Mutton Soup' },
    });

    const res = await callAiJsonWithFailover({
      prompt: 'mutton soup',
      geminiResponseSchema: {},
      geminiCaller,
      groqCaller,
    });

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('groq');
    expect(groqCaller).toHaveBeenCalledTimes(1);
  });

  it('falls back to curated recipes when both Gemini and Groq fail', async () => {
    const result = await orchestrateRecipeGeneration({
      pantry: BASE_PANTRY,
      preferences: VEG_PREFS,
      freeTextRequest: '',
      aiConfigured: true,
      generator: async () => ({
        ok: false,
        candidates: [],
        errorCode: 'QUOTA_EXCEEDED',
        errorMessage: 'Both providers exhausted.',
      }),
    });

    expect(result.usedFallback).toBe(true);
    expect(result.accepted.length).toBeGreaterThan(0);
    expect(result.errorCode).toBe('QUOTA_EXCEEDED');
  });

  it('rejects Groq output violating diet, allergy, or unknown ingredients via deterministic checks', async () => {
    // Lane B: non-veg / peanut / unknown ingredient candidate from Groq is rejected by validator
    const badLaneB = await orchestrateRecipeGeneration({
      pantry: BASE_PANTRY,
      preferences: VEG_PREFS,
      freeTextRequest: '',
      aiConfigured: true,
      generator: async () => ({
        ok: true,
        provider: 'groq',
        candidates: [
          {
            name: 'Peanut Chicken',
            description: 'Violates diet and allergy',
            servings: 2,
            cookingMinutes: 20,
            maxConcurrentBurners: 1,
            requiredEquipment: ['pan'],
            ingredients: [
              { ingredientName: 'chicken', quantity: 200, unit: 'g' },
              { ingredientName: 'peanut', quantity: 30, unit: 'g' },
              { ingredientName: 'mystery_spice_xyz', quantity: 5, unit: 'g' },
            ],
            steps: ['Cook chicken with peanut.'],
          },
        ],
      }),
    });

    expect(badLaneB.rejected.length).toBe(2);
    expect(badLaneB.accepted.every((a) => a.source === 'fallback')).toBe(true);
    expect(badLaneB.rejected[0].validation.reasonCodes).toContain('DIET_MISMATCH');
    expect(badLaneB.rejected[0].validation.reasonCodes).toContain('ALLERGEN_PRESENT');
    expect(badLaneB.rejected[0].validation.reasonCodes).toContain('UNKNOWN_INGREDIENT');

    // Lane A: dish violating vegetarian diet is blocked by Lane A hard checks
    const badLaneA = await generateRequestedDish({
      freeTextRequest: 'mutton soup',
      pantry: BASE_PANTRY,
      preferences: VEG_PREFS,
      aiConfigured: true,
      rawGenerator: async () => ({
        ok: true,
        parsedJson: {
          name: 'Mutton Soup',
          description: 'Traditional mutton soup',
          servings: 2,
          cookingMinutes: 30,
          maxConcurrentBurners: 1,
          requiredEquipment: ['pot'],
          dietType: 'non_vegetarian',
          allergens: [],
          ingredients: [
            { ingredientName: 'mutton', quantity: 250, unit: 'g' },
            { ingredientName: 'onion', quantity: 1, unit: 'piece' },
          ],
          steps: ['Simmer mutton with spices.'],
        },
      }),
    });

    expect(badLaneA.status).toBe('blocked');
    expect(badLaneA.blockReason).toContain('vegetarian');
  });

  it('/api/health reports provider booleans without exposing any keys', async () => {
    process.env.GROQ_API_KEY = FAKE_GROQ_KEY;
    delete process.env.GEMINI_API_KEY;

    const res = await healthGet();
    const body = await res.json();
    expect(body).toEqual({
      ok: true,
      aiAvailable: true,
      providers: {
        gemini: false,
        groq: true,
      },
    });
    expect(JSON.stringify(body)).not.toContain(FAKE_GROQ_KEY);
  });
});
