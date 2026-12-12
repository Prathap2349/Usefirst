import { describe, expect, it, vi } from 'vitest';
import { buildPrompt } from '@/lib/recipes/gemini';
import {
  GeminiGeneratorFn,
  orchestrateRecipeGeneration,
} from '@/lib/recipes/orchestrator';
import {
  noveltyScore,
  rankValidatedEntries,
  requestMatchScore,
} from '@/lib/recipes/ranking';
import { analyseRequest } from '@/lib/recipes/requestIntent';
import {
  CookingPreferences,
  PantryItem,
  RecipeCandidate,
  ValidatedRecipeEntry,
} from '@/lib/types';

const BASE_PREFS: CookingPreferences = {
  diet: 'egg',
  allergies: [],
  excludedIngredientIds: [],
  maxCookingMinutes: 35,
  availableBurners: 2,
  assumeStaples: true,
};

function makeRecipe(
  name: string,
  ingredients: { ingredientName: string; quantity: number; unit: string }[]
): RecipeCandidate {
  return {
    name,
    description: `${name} cooked at home.`,
    servings: 2,
    cookingMinutes: 20,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pan'],
    ingredients,
    steps: ['Cook the ingredients until ready.'],
  };
}

describe('requestIntent — analyseRequest', () => {
  it('flags "curd rice with boiled egg" as specific, missing rice/curd/egg, and infeasible with potato/tomato/onion/garlic pantry', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'garlic', quantity: 4, unit: 'piece', priority: 'Normal' },
    ];

    const intent = analyseRequest({
      freeTextRequest: 'curd rice with boiled egg',
      pantry,
      preferences: BASE_PREFS,
    });

    expect(intent.kind).toBe('specific');
    expect(intent.requestedIngredientIds.sort()).toEqual(['curd', 'egg', 'rice']);
    expect(intent.missingFromPantry.map((m) => m.ingredientId).sort()).toEqual([
      'curd',
      'egg',
      'rice',
    ]);
    expect(intent.feasible).toBe(false);
    expect(intent.message).toContain('Rice');
    expect(intent.message).toContain('Curd');
    expect(intent.message).toContain('Egg');
  });

  it('marks "curd rice with boiled egg" feasible when rice, curd, and egg are in pantry', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      { ingredientId: 'curd', quantity: 150, unit: 'g', priority: 'Normal' },
      { ingredientId: 'egg', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];

    const intent = analyseRequest({
      freeTextRequest: 'curd rice with boiled egg',
      pantry,
      preferences: BASE_PREFS,
    });

    expect(intent.kind).toBe('specific');
    expect(intent.missingFromPantry).toHaveLength(0);
    expect(intent.conflicts).toHaveLength(0);
    expect(intent.feasible).toBe(true);
  });

  it('treats empty text and quick prompts as generic', () => {
    for (const text of [
      '',
      'Surprise Me',
      'Quick Breakfast',
      'Lunch Ideas',
      'Dinner Ideas',
      'Snacks',
      'Something Different',
      'Use My Today Ingredients',
    ]) {
      const intent = analyseRequest({
        freeTextRequest: text,
        pantry: [],
        preferences: BASE_PREFS,
      });
      expect(intent.kind).toBe('generic');
    }
  });

  it('recognizes Tamil aliases in free-text requests', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];
    const intent = analyseRequest({
      freeTextRequest: 'தக்காளி அரிசி',
      pantry,
      preferences: BASE_PREFS,
    });

    expect(intent.kind).toBe('specific');
    expect(intent.requestedIngredientIds).toEqual(['tomato', 'rice']);
    expect(intent.missingFromPantry.map((m) => m.ingredientId)).toEqual(['rice']);
    expect(intent.feasible).toBe(true);
  });

  it('flags diet conflict when vegetarian user requests egg', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      { ingredientId: 'curd', quantity: 150, unit: 'g', priority: 'Normal' },
      { ingredientId: 'egg', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];
    const intent = analyseRequest({
      freeTextRequest: 'curd rice with boiled egg',
      pantry,
      preferences: { ...BASE_PREFS, diet: 'vegetarian' },
    });

    expect(intent.conflicts.length).toBeGreaterThan(0);
    expect(intent.feasible).toBe(false);
  });
});

describe('ranking — requestMatchScore, noveltyScore, rankValidatedEntries', () => {
  it('ranks matching recipe first for specific requests and lowers recently shown names without changing Rescue Score', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      { ingredientId: 'curd', quantity: 150, unit: 'g', priority: 'Normal' },
      { ingredientId: 'egg', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];

    const intent = analyseRequest({
      freeTextRequest: 'curd rice with boiled egg',
      pantry,
      preferences: BASE_PREFS,
    });

    const potatoDish = makeRecipe('Jeera Aloo', [
      { ingredientName: 'potato', quantity: 2, unit: 'piece' },
    ]);
    const curdEggDish = makeRecipe('Curd Rice with Boiled Egg', [
      { ingredientName: 'rice', quantity: 150, unit: 'g' },
      { ingredientName: 'curd', quantity: 100, unit: 'g' },
      { ingredientName: 'egg', quantity: 2, unit: 'piece' },
    ]);

    expect(requestMatchScore(curdEggDish, intent)).toBeGreaterThan(
      requestMatchScore(potatoDish, intent)
    );
    expect(noveltyScore(potatoDish, ['Jeera Aloo'])).toBe(0);
    expect(noveltyScore(curdEggDish, ['Jeera Aloo'])).toBe(100);

    const entries: ValidatedRecipeEntry[] = [
      {
        candidate: potatoDish,
        source: 'ai',
        validation: {
          passed: true,
          reasonCodes: ['VALIDATION_PASSED'],
          score: {
            total: 90,
            useSoonScore: 50,
            weightedPantryScore: 20,
            missingScore: 20,
            soonUsedCount: 0,
            soonTotalCount: 0,
            pantryCoveredCount: 1,
            pantryTotalCount: 4,
            missingCount: 0,
          },
          missingIngredients: [],
          usedIngredients: [],
          shortfalls: [],
          normalizedSignature: 'jeera aloo::potato',
        },
      },
      {
        candidate: curdEggDish,
        source: 'ai',
        validation: {
          passed: true,
          reasonCodes: ['VALIDATION_PASSED'],
          score: {
            total: 90,
            useSoonScore: 50,
            weightedPantryScore: 20,
            missingScore: 20,
            soonUsedCount: 0,
            soonTotalCount: 0,
            pantryCoveredCount: 3,
            pantryTotalCount: 4,
            missingCount: 0,
          },
          missingIngredients: [],
          usedIngredients: [],
          shortfalls: [],
          normalizedSignature: 'curd rice with boiled egg::curd,egg,rice',
        },
      },
    ];

    const ranked = rankValidatedEntries(entries, intent, ['Jeera Aloo']);
    expect(ranked[0].candidate.name).toBe('Curd Rice with Boiled Egg');
    // Rescue Score must remain untouched
    expect(ranked[0].validation.score.total).toBe(90);
  });
});

describe('buildPrompt — REQUESTED DISH, RECENTLY SHOWN, and hard constraints', () => {
  const pantry: PantryItem[] = [
    { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
  ];

  it('includes REQUESTED DISH and RECENTLY SHOWN only when relevant and preserves all hard constraints', () => {
    const specificPrompt = buildPrompt({
      pantry,
      preferences: BASE_PREFS,
      freeTextRequest: 'curd rice with boiled egg',
      count: 5,
      recentRecipeNames: ['Jeera Aloo', 'Tomato Rice'],
    });

    expect(specificPrompt).toContain('REQUESTED DISH:');
    expect(specificPrompt).toContain('RECENTLY SHOWN (do not repeat these names):');
    expect(specificPrompt).toContain('Jeera Aloo');
    expect(specificPrompt).toContain('HARD CONSTRAINTS (MUST BE SATISFIED):');
    expect(specificPrompt).toContain('servings MUST be exactly 2');

    const genericPrompt = buildPrompt({
      pantry,
      preferences: BASE_PREFS,
      freeTextRequest: 'Quick Breakfast',
      count: 5,
      recentRecipeNames: [],
    });

    expect(genericPrompt).not.toContain('REQUESTED DISH:');
    expect(genericPrompt).not.toContain('RECENTLY SHOWN');
    expect(genericPrompt).toContain('HARD CONSTRAINTS (MUST BE SATISFIED):');
  });
});

describe('orchestrateRecipeGeneration — ranking, name dedupe, requestAnalysis, and quota', () => {
  it('returns best 3 by rank, excludes rejected recipes, dedupes by name, and attaches requestAnalysis', async () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      { ingredientId: 'curd', quantity: 150, unit: 'g', priority: 'Normal' },
      { ingredientId: 'egg', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];

    const mockGen = vi.fn<GeminiGeneratorFn>().mockResolvedValueOnce({
      ok: true,
      candidates: [
        makeRecipe('Jeera Aloo', [
          { ingredientName: 'potato', quantity: 2, unit: 'piece' },
        ]),
        // Duplicate name with slightly different ingredients
        makeRecipe('Jeera Aloo!', [
          { ingredientName: 'potato', quantity: 1, unit: 'piece' },
        ]),
        makeRecipe('Curd Rice with Boiled Egg', [
          { ingredientName: 'rice', quantity: 150, unit: 'g' },
          { ingredientName: 'curd', quantity: 100, unit: 'g' },
          { ingredientName: 'egg', quantity: 2, unit: 'piece' },
        ]),
        // Invalid unknown ingredient -> rejected, never in accepted
        makeRecipe('Broken Dish', [
          { ingredientName: 'mystery_spice', quantity: 5, unit: 'g' },
        ]),
        makeRecipe('Egg Fried Rice', [
          { ingredientName: 'rice', quantity: 150, unit: 'g' },
          { ingredientName: 'egg', quantity: 2, unit: 'piece' },
        ]),
      ],
    });

    const res = await orchestrateRecipeGeneration({
      pantry,
      preferences: BASE_PREFS,
      freeTextRequest: 'curd rice with boiled egg',
      recentRecipeNames: ['Jeera Aloo'],
      generator: mockGen,
      aiConfigured: true,
    });

    expect(res.callsMade).toBe(1);
    expect(res.accepted).toHaveLength(3);
    expect(res.accepted[0].candidate.name).toBe('Curd Rice with Boiled Egg');
    expect(res.accepted.some((a) => a.candidate.name === 'Broken Dish')).toBe(
      false
    );
    expect(
      res.accepted.filter((a) => a.candidate.name.startsWith('Jeera Aloo'))
    ).toHaveLength(1);
    expect(res.rejected.some((r) => r.candidate.name === 'Broken Dish')).toBe(
      true
    );
    expect(res.requestAnalysis?.kind).toBe('specific');
    expect(res.requestAnalysis?.feasible).toBe(true);
  });

  it('keeps quota error behaviour unchanged and returns requestAnalysis', async () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];
    const mockGen = vi.fn<GeminiGeneratorFn>().mockResolvedValue({
      ok: false,
      candidates: [],
      errorCode: 'QUOTA_EXCEEDED',
      errorMessage: 'AI service quota is temporarily exhausted.',
    });

    const res = await orchestrateRecipeGeneration({
      pantry,
      preferences: BASE_PREFS,
      freeTextRequest: 'curd rice with boiled egg',
      generator: mockGen,
      aiConfigured: true,
    });

    expect(mockGen).toHaveBeenCalledTimes(1);
    expect(res.errorCode).toBe('QUOTA_EXCEEDED');
    expect(res.requestAnalysis?.kind).toBe('specific');
    expect(res.requestAnalysis?.feasible).toBe(false);
    expect(res.requestAnalysis?.missing).toHaveLength(3);
  });
});
