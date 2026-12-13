import { describe, expect, it } from 'vitest';
import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import { CURATED_FALLBACK_RECIPES } from '@/lib/recipes/fallbacks';
import { orchestrateRecipeGeneration } from '@/lib/recipes/orchestrator';
import { rankValidatedEntries } from '@/lib/recipes/ranking';
import { repairSafeRecipeCandidate } from '@/lib/recipes/repairCandidate';
import { applyRecipeTweak } from '@/lib/recipes/tweakRecipe';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { PantryItem, RecipeCandidate, ValidatedRecipeEntry } from '@/lib/types';
import { validateRecipeCandidate } from '@/lib/validator/engine';
import { RecipeCandidateSchema } from '@/lib/validator/schema';

describe('Phase 2 — Star ratings in ranking', () => {
  it('hides 1-2 star dishes and boosts dishes similar to 4-5 star recipes', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 3, unit: 'piece', priority: 'Today' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];

    const makeEntry = (name: string): ValidatedRecipeEntry => {
      const candidate: RecipeCandidate = {
        name,
        description: 'Test dish',
        servings: 2,
        cookingMinutes: 20,
        maxConcurrentBurners: 1,
        requiredEquipment: ['Pan'],
        ingredients: [
          { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
          { ingredientName: 'rice', quantity: 150, unit: 'g' },
        ],
        steps: ['Cook ingredients together.'],
      };
      const validation = validateRecipeCandidate(candidate, pantry, DEFAULT_PREFERENCES);
      if (!validation.passed) throw new Error('Expected valid fixture');
      return { candidate, validation, source: 'ai' };
    };

    const entries = [
      makeEntry('Quick Jeera Aloo'),
      makeEntry('Spiced Tomato Rice'),
      makeEntry('Plain Potato Fry'),
    ];

    const ranked = rankValidatedEntries(
      entries,
      {
        kind: 'generic',
        rawText: '',
        requestedIngredientIds: [],
        dishKeywords: [],
        missingFromPantry: [],
        conflicts: [],
        feasible: true,
      },
      [],
      [
        { name: 'Quick Jeera Aloo', rating: 1 },
        { name: 'Simple Tomato Rice', rating: 5 },
      ]
    );

    const names = ranked.map((r) => r.candidate.name);
    expect(names).not.toContain('Quick Jeera Aloo');
    expect(names[0]).toBe('Spiced Tomato Rice');
  });
});

describe('Phase 2 — Safe candidate repair before rejecting', () => {
  it('converts kg/litre and rescales servings to 2', () => {
    const raw = {
      name: 'Rescaled Tomato Rice',
      description: 'Cooked for 4 servings with kg and litre.',
      servings: 4,
      cookingMinutes: 25,
      maxConcurrentBurners: 1,
      requiredEquipment: ['Pot'],
      ingredients: [
        { ingredientName: 'rice', quantity: 0.4, unit: 'kg' },
        { ingredientName: 'tomato', quantity: 4, unit: 'pieces' },
        { ingredientName: 'water', quantity: 0.8, unit: 'litre' },
      ],
      steps: ['Cook rice with tomatoes and water.'],
    };

    const repaired = repairSafeRecipeCandidate(raw) as RecipeCandidate;
    expect(repaired.servings).toBe(2);
    expect(repaired.ingredients[0]).toEqual({
      ingredientName: 'rice',
      quantity: 200,
      unit: 'g',
    });
    expect(repaired.ingredients[1]).toEqual({
      ingredientName: 'tomato',
      quantity: 2,
      unit: 'piece',
    });
    expect(repaired.ingredients[2]).toEqual({
      ingredientName: 'water',
      quantity: 400,
      unit: 'ml',
    });
  });

  it('orchestrator repairs safe unit/serving mistakes before rejecting', async () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 3, unit: 'piece', priority: 'Today' },
      { ingredientId: 'rice', quantity: 250, unit: 'g', priority: 'Normal' },
    ];

    const res = await orchestrateRecipeGeneration({
      pantry,
      preferences: DEFAULT_PREFERENCES,
      freeTextRequest: '',
      lane: 'pantry',
      aiConfigured: true,
      generator: async () => ({
        ok: true,
        provider: 'gemini',
        candidates: [
          {
            name: 'Repaired Tomato Rice',
            description: 'Needs safe repair.',
            servings: 4,
            cookingMinutes: 20,
            maxConcurrentBurners: 1,
            requiredEquipment: ['Pot'],
            ingredients: [
              { ingredientName: 'rice', quantity: 0.3, unit: 'kg' },
              { ingredientName: 'tomato', quantity: 4, unit: 'pieces' },
            ],
            steps: ['Cook rice and tomatoes.'],
          },
        ],
      }),
    });

    expect(res.accepted.some((a) => a.candidate.name === 'Repaired Tomato Rice')).toBe(
      true
    );
  });
});

describe('Phase 2 — Curated fallback library (>= 50 recipes)', () => {
  it('contains at least 50 recipes and all pass schema and dictionary checks', () => {
    expect(CURATED_FALLBACK_RECIPES.length).toBeGreaterThanOrEqual(50);

    for (const recipe of CURATED_FALLBACK_RECIPES) {
      const schemaRes = RecipeCandidateSchema.safeParse(recipe);
      expect(schemaRes.success, `Schema failed for ${recipe.name}`).toBe(true);
      expect(recipe.servings).toBe(2);

      for (const ing of recipe.ingredients) {
        const resolved = resolveIngredientAlias(ing.ingredientName);
        expect(
          resolved.status,
          `Ingredient "${ing.ingredientName}" in "${recipe.name}" failed resolution`
        ).toBe('matched');
        if (resolved.status === 'matched') {
          expect(
            ing.unit,
            `Unit mismatch for "${ing.ingredientName}" in "${recipe.name}"`
          ).toBe(resolved.ingredient.defaultUnit);
        }
      }
    }
  });
});

describe('Phase 2 — One-tap recipe tweaks with re-validation', () => {
  it('applies tweaks and re-validates through validateRecipeCandidate', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Today' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 250, unit: 'g', priority: 'Normal' },
      { ingredientId: 'chilli_powder', quantity: 20, unit: 'g', priority: 'Normal' },
    ];
    const base: RecipeCandidate = {
      name: 'Spiced Tomato Rice',
      description: 'Flavorful tomato rice.',
      servings: 2,
      cookingMinutes: 25,
      maxConcurrentBurners: 1,
      requiredEquipment: ['Pan'],
      ingredients: [
        { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'rice', quantity: 150, unit: 'g' },
        { ingredientName: 'chilli_powder', quantity: 6, unit: 'g' },
      ],
      steps: ['Saute onions and tomato with chilli powder, then cook rice.'],
    };

    const lessSpicy = applyRecipeTweak(base, 'less_spicy', pantry, DEFAULT_PREFERENCES);
    expect(lessSpicy.validation.passed).toBe(true);
    const chilli = lessSpicy.candidate.ingredients.find(
      (i) => i.ingredientName === 'chilli_powder'
    );
    expect(chilli?.quantity).toBe(3);

    const noOnion = applyRecipeTweak(base, 'no_onion_garlic', pantry, DEFAULT_PREFERENCES);
    expect(noOnion.validation.passed).toBe(true);
    expect(
      noOnion.candidate.ingredients.some((i) => i.ingredientName === 'onion')
    ).toBe(false);
  });
});
