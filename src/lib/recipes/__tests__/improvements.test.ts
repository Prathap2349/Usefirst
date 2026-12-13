import { describe, expect, it } from 'vitest';
import { getIngredientSubstitutions } from '@/lib/ingredients/substitutions';
import { suggestWeeklyPlan } from '@/lib/recipes/plannerSuggestions';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { PantryItem, SavedRecipeRecord } from '@/lib/types';

describe('getIngredientSubstitutions', () => {
  it('returns dietary- and allergy-safe substitutes and prioritizes pantry items', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tofu', quantity: 200, unit: 'g', priority: 'Today' },
    ];
    const subs = getIngredientSubstitutions(
      'paneer',
      200,
      pantry,
      DEFAULT_PREFERENCES
    );

    expect(subs.length).toBeGreaterThan(0);
    expect(subs[0].substituteId).toBe('tofu');
    expect(subs[0].inPantry).toBe(true);
  });

  it('excludes substitutes that violate user allergies or excluded ingredients', () => {
    const subs = getIngredientSubstitutions('curd', 100, [], {
      ...DEFAULT_PREFERENCES,
      allergies: ['milk'],
      excludedIngredientIds: ['lemon'],
    });

    const ids = subs.map((s) => s.substituteId);
    expect(ids).not.toContain('lemon');
    expect(ids).not.toContain('milk');
    expect(ids).toContain('coconut_milk');
  });

  it('blocks nut substitutes when peanut allergy is selected', () => {
    const subs = getIngredientSubstitutions('cashew', 30, [], {
      ...DEFAULT_PREFERENCES,
      allergies: ['peanut'],
    });

    expect(subs.map((s) => s.substituteId)).not.toContain('peanut');
  });
});

describe('suggestWeeklyPlan', () => {
  it('fills empty lunch and dinner slots prioritizing Today pantry items and avoiding repeats', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'spinach', quantity: 200, unit: 'g', priority: 'Today' },
      { ingredientId: 'potato', quantity: 3, unit: 'piece', priority: 'Normal' },
    ];

    const savedRecipes: SavedRecipeRecord[] = [
      {
        id: '1',
        signature: 'sig-aloo-palak',
        savedAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        isFavourite: true,
        source: 'ai',
        candidate: {
          name: 'Aloo Palak',
          description: 'Spinach and potato stir fry',
          servings: 2,
          cookingMinutes: 25,
          maxConcurrentBurners: 1,
          requiredEquipment: ['Pan'],
          ingredients: [
            { ingredientName: 'spinach', quantity: 150, unit: 'g' },
            { ingredientName: 'potato', quantity: 2, unit: 'piece' },
          ],
          steps: ['Cook potatoes and spinach.'],
        },
      },
      {
        id: '2',
        signature: 'sig-tomato-rice',
        savedAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        isFavourite: false,
        source: 'fallback',
        candidate: {
          name: 'Tomato Rice',
          description: 'Spiced tomato rice',
          servings: 2,
          cookingMinutes: 20,
          maxConcurrentBurners: 1,
          requiredEquipment: ['Pot'],
          ingredients: [
            { ingredientName: 'rice', quantity: 200, unit: 'g' },
            { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
          ],
          steps: ['Cook tomato rice.'],
        },
      },
    ];

    const suggestions = suggestWeeklyPlan({
      savedRecipes,
      history: [],
      pantry,
      existingPlan: [
        {
          id: 'existing-1',
          day: 'Monday',
          slot: 'lunch',
          recipeName: 'Existing Meal',
          completed: false,
          addedAt: '2026-12-01T00:00:00Z',
        },
      ],
    });

    // 7 days * 2 slots - 1 occupied = 13
    expect(suggestions.length).toBe(13);
    expect(suggestions[0].day).toBe('Monday');
    expect(suggestions[0].slot).toBe('dinner');
    // Highest priority Today item recipe comes first
    expect(suggestions[0].recipeName).toBe('Aloo Palak');
    // Second slot should not repeat Aloo Palak
    expect(suggestions[1].recipeName).toBe('Tomato Rice');
  });
});
