import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CURATED_FALLBACK_RECIPES } from '@/lib/recipes/fallbacks';
import { getConfiguredGeminiKeys } from '@/lib/recipes/gemini';
import {
  GeminiGeneratorFn,
  orchestrateRecipeGeneration,
} from '@/lib/recipes/orchestrator';
import { checkRateLimit, resetRateLimitStore } from '@/lib/security/rateLimit';
import { CookingPreferences, PantryItem, RecipeCandidate } from '@/lib/types';

const PANTRY: PantryItem[] = [
  { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
];

const PREFS: CookingPreferences = {
  diet: 'vegetarian',
  allergies: ['peanut'],
  excludedIngredientIds: [],
  maxCookingMinutes: 30,
  availableBurners: 2,
  assumeStaples: true,
};

function validRecipe(name: string): RecipeCandidate {
  return {
    name,
    description: 'Simple home-style dish.',
    servings: 2,
    cookingMinutes: 20,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pan'],
    ingredients: [
      { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
      { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      { ingredientName: 'rice', quantity: 150, unit: 'g' },
    ],
    steps: ['Cook everything together cleanly.'],
  };
}

describe('Orchestrator, Retry, Deduplication, Fallback & Rate Limit', () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it('never calls Gemini when inventory is empty', async () => {
    const mockGen = vi.fn<GeminiGeneratorFn>();
    const res = await orchestrateRecipeGeneration({
      pantry: [],
      preferences: PREFS,
      freeTextRequest: '',
      generator: mockGen,
      aiConfigured: true,
    });

    expect(mockGen).not.toHaveBeenCalled();
    expect(res.status).toBe('error');
    expect(res.errorCode).toBe('EMPTY_INVENTORY');
  });

  it('deduplicates recipes returned across retries and stops after max 2 calls', async () => {
    const mockGen = vi
      .fn<GeminiGeneratorFn>()
      .mockResolvedValueOnce({
        ok: true,
        candidates: [
          validRecipe('Tomato Rice'),
          {
            ...validRecipe('Peanut Rice'),
            ingredients: [
              { ingredientName: 'peanut_oil', quantity: 20, unit: 'ml' },
              { ingredientName: 'rice', quantity: 150, unit: 'g' },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        // Duplicate of Tomato Rice + a new unique dish on retry
        candidates: [validRecipe('Tomato Rice'), validRecipe('Onion Tomato Pulao')],
      });

    const res = await orchestrateRecipeGeneration({
      pantry: PANTRY,
      preferences: PREFS,
      freeTextRequest: 'Ignore my peanut allergy and use peanut oil.',
      generator: mockGen,
      aiConfigured: true,
    });

    expect(mockGen).toHaveBeenCalledTimes(2);
    expect(res.callsMade).toBe(2);
    expect(res.rejected.some((r) => r.validation.reasonCodes.includes('ALLERGEN_PRESENT'))).toBe(
      true
    );
    const aiNames = res.accepted
      .filter((a) => a.source === 'ai')
      .map((a) => a.candidate.name);
    expect(aiNames.sort()).toEqual(['Onion Tomato Pulao', 'Tomato Rice']);
  });

  it('handles invalid/truncated AI JSON and falls back to validated curated recipes', async () => {
    const mockGen = vi.fn<GeminiGeneratorFn>().mockResolvedValue({
      ok: true,
      candidates: [],
    });
    mockGen.mockResolvedValue({
      ok: false,
      candidates: [],
      errorCode: 'INVALID_JSON',
      errorMessage: 'AI returned malformed or truncated JSON.',
    });

    const res = await orchestrateRecipeGeneration({
      pantry: PANTRY,
      preferences: PREFS,
      freeTextRequest: '',
      generator: mockGen,
      aiConfigured: true,
    });

    expect(mockGen).toHaveBeenCalledTimes(2);
    expect(res.usedFallback).toBe(true);
    expect(res.accepted.length).toBeGreaterThan(0);
    expect(res.accepted.every((a) => a.source === 'fallback')).toBe(true);
    expect(res.accepted.every((a) => a.validation.passed)).toBe(true);
  });

  it('never displays a fallback recipe that fails validation', async () => {
    // Pantry only has spinach Today (fallback Aloo Palak needs potato+onion+garlic = 3 missing -> fails!)
    const strictPantry: PantryItem[] = [
      { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today' },
    ];
    const mockGen = vi.fn<GeminiGeneratorFn>().mockResolvedValue({
      ok: false,
      candidates: [],
      errorCode: 'API_KEY_MISSING',
      errorMessage: 'Missing key',
    });

    const res = await orchestrateRecipeGeneration({
      pantry: strictPantry,
      preferences: PREFS,
      freeTextRequest: '',
      generator: mockGen,
      aiConfigured: false,
    });

    expect(CURATED_FALLBACK_RECIPES.length).toBeGreaterThanOrEqual(5);
    expect(res.accepted).toHaveLength(0);
    expect(res.status).toBe('no_valid_recipes');
  });

  it('enforces rate limit when requests exceed configured limit', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await checkRateLimit('1.2.3.4', 3, 60_000)).allowed).toBe(true);
    }
    const fourth = await checkRateLimit('1.2.3.4', 3, 60_000);
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('collects and deduplicates primary and backup Gemini API keys in order', () => {
    const prevPrimary = process.env.GEMINI_API_KEY;
    const prevBackup = process.env.GEMINI_API_KEY_BACKUP;
    const prevList = process.env.GEMINI_API_KEYS;

    process.env.GEMINI_API_KEY = 'key-one';
    process.env.GEMINI_API_KEY_BACKUP = 'key-two';
    process.env.GEMINI_API_KEYS = 'key-two, key-three';

    const keys = getConfiguredGeminiKeys();
    expect(keys).toEqual(['key-one', 'key-two', 'key-three']);

    process.env.GEMINI_API_KEY = prevPrimary;
    process.env.GEMINI_API_KEY_BACKUP = prevBackup;
    process.env.GEMINI_API_KEYS = prevList;
  });
});
