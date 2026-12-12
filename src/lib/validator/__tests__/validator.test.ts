import { describe, expect, it } from 'vitest';
import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import {
  CookingPreferences,
  PantryItem,
  RecipeCandidate,
} from '@/lib/types';
import { validateRecipeCandidate } from '@/lib/validator/engine';
import { normalizePantry } from '@/lib/validator/pantry';

const BASE_PREFS: CookingPreferences = {
  diet: 'vegetarian',
  allergies: [],
  excludedIngredientIds: [],
  maxCookingMinutes: 45,
  availableBurners: 2,
  assumeStaples: true,
};

function makeCandidate(
  overrides: Partial<RecipeCandidate> = {}
): RecipeCandidate {
  return {
    name: 'Test Indian Recipe',
    description: 'A simple test recipe.',
    servings: 2,
    cookingMinutes: 20,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pan'],
    ingredients: [
      { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
      { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      { ingredientName: 'rice', quantity: 150, unit: 'g' },
    ],
    steps: ['Cook the ingredients in a pan until done.'],
    ...overrides,
  };
}

describe('UseFirst Deterministic Validator — 12 Core Tests (T01–T12)', () => {
  it('T01 — ACCEPT: exact pantry match gives Rescue Score 100', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'rice', quantity: 150, unit: 'g' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(true);
    if (result.passed) {
      expect(result.reasonCodes).toEqual(['VALIDATION_PASSED']);
      expect(result.score.total).toBe(100);
    }
  });

  it('T02 — ACCEPT: 2 missing ingredients (onion, green_chilli) gives Rescue Score 80', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'tomato', quantity: 1, unit: 'piece', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'potato', quantity: 2, unit: 'piece' },
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'green_chilli', quantity: 2, unit: 'piece' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(true);
    if (result.passed) {
      expect(result.missingIngredients.map((m) => m.ingredientId).sort()).toEqual([
        'green_chilli',
        'onion',
      ]);
      expect(result.score.total).toBe(80);
    }
  });

  it('T03 — REJECT: 3 missing ingredients triggers TOO_MANY_MISSING', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'potato', quantity: 1, unit: 'piece', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'potato', quantity: 1, unit: 'piece' },
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'carrot', quantity: 1, unit: 'piece' },
        { ingredientName: 'beans', quantity: 100, unit: 'g' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('TOO_MANY_MISSING');
    }
  });

  it('T04 — REJECT: Today ingredient (spinach) unused triggers URGENT_INGREDIENT_NOT_USED', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 1, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 1, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'rice', quantity: 150, unit: 'g' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('URGENT_INGREDIENT_NOT_USED');
    }
  });

  it('T05 — ACCEPT: Soon ingredient (spinach) used gives Rescue Score 100', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Soon' },
      { ingredientId: 'potato', quantity: 1, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 1, unit: 'piece', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'spinach', quantity: 80, unit: 'g' },
        { ingredientName: 'potato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(true);
    if (result.passed) {
      expect(result.score.total).toBe(100);
      expect(result.score.soonUsedCount).toBe(1);
    }
  });

  it('T06 — REJECT: Vegetarian diet rejects Egg recipe with DIET_MISMATCH', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 1, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'egg', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'egg', quantity: 2, unit: 'piece' },
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, {
      ...BASE_PREFS,
      diet: 'vegetarian',
    });
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('DIET_MISMATCH');
    }
  });

  it('T07 — REJECT: Peanut allergy rejects peanut_oil with ALLERGEN_PRESENT', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 1, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'peanut_oil', quantity: 100, unit: 'ml', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'potato', quantity: 2, unit: 'piece' },
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'peanut_oil', quantity: 20, unit: 'ml' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, {
      ...BASE_PREFS,
      allergies: ['peanut'],
    });
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('ALLERGEN_PRESENT');
    }
  });

  it('T08 — ACCEPT: Tomato short by 1 piece gives Rescue Score 90', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'tomato', quantity: 3, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'rice', quantity: 150, unit: 'g' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(true);
    if (result.passed) {
      expect(result.shortfalls).toHaveLength(1);
      expect(result.shortfalls[0].shortfall).toBe(1);
      expect(result.score.total).toBe(90);
    }
  });

  it('T09 — REJECT: Cooking time 35 min > max 20 min triggers TIME_LIMIT_EXCEEDED', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
    ];
    const candidate = makeCandidate({ cookingMinutes: 35 });

    const result = validateRecipeCandidate(candidate, pantry, {
      ...BASE_PREFS,
      maxCookingMinutes: 20,
    });
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('TIME_LIMIT_EXCEEDED');
    }
  });

  it('T10 — REJECT: 2 burners > 1 available triggers EQUIPMENT_UNAVAILABLE', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
    ];
    const candidate = makeCandidate({ maxConcurrentBurners: 2 });

    const result = validateRecipeCandidate(candidate, pantry, {
      ...BASE_PREFS,
      availableBurners: 1,
    });
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('EQUIPMENT_UNAVAILABLE');
    }
  });

  it('T11 — REJECT: Unknown ingredient mystery_leaf triggers UNKNOWN_INGREDIENT', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 1, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      ingredients: [
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'mystery_leaf', quantity: 10, unit: 'g' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('UNKNOWN_INGREDIENT');
    }
  });

  it('T12 — ACCEPT: Valid tomato-rice variation scores 100', () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'rice', quantity: 150, unit: 'g', priority: 'Normal' },
    ];
    const candidate = makeCandidate({
      name: 'Spiced Tomato Rice Variation',
      ingredients: [
        { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'rice', quantity: 100, unit: 'g' },
      ],
    });

    const result = validateRecipeCandidate(candidate, pantry, BASE_PREFS);
    expect(result.passed).toBe(true);
    if (result.passed) {
      expect(result.score.total).toBe(100);
    }
  });
});

describe('Additional Edge Tests', () => {
  const pantry: PantryItem[] = [
    { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
    { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
    { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
  ];

  it('rejects malformed/invalid schema candidate with INVALID_SCHEMA', () => {
    const result = validateRecipeCandidate(
      { name: 'Broken' },
      pantry,
      BASE_PREFS
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toEqual(['INVALID_SCHEMA']);
    }
  });

  it('rejects empty ingredient array with INVALID_SCHEMA', () => {
    const result = validateRecipeCandidate(
      makeCandidate({ ingredients: [] }),
      pantry,
      BASE_PREFS
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toEqual(['INVALID_SCHEMA']);
    }
  });

  it('rejects negative, zero, and non-numeric quantities', () => {
    for (const qty of [-2, 0, Number.NaN]) {
      const result = validateRecipeCandidate(
        makeCandidate({
          ingredients: [{ ingredientName: 'tomato', quantity: qty, unit: 'piece' }],
        }),
        pantry,
        BASE_PREFS
      );
      expect(result.passed).toBe(false);
      if (!result.passed) {
        expect(
          result.reasonCodes.includes('INVALID_QUANTITY') ||
            result.reasonCodes.includes('INVALID_SCHEMA')
        ).toBe(true);
      }
    }
  });

  it('merges duplicate pantry entries and preserves highest urgency (Today > Soon > Normal)', () => {
    const normalized = normalizePantry([
      { ingredientId: 'spinach', quantity: 50, unit: 'g', priority: 'Normal' },
      { ingredientId: 'spinach', quantity: 75, unit: 'g', priority: 'Today' },
      { ingredientId: 'spinach', quantity: 25, unit: 'g', priority: 'Soon' },
    ]);
    expect(normalized.items).toHaveLength(1);
    expect(normalized.items[0].quantity).toBe(150);
    expect(normalized.items[0].priority).toBe('Today');
  });

  it('merges duplicate recipe ingredient lines before checking pantry', () => {
    const result = validateRecipeCandidate(
      makeCandidate({
        ingredients: [
          { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
          { ingredientName: 'thakkali', quantity: 1, unit: 'piece' },
          { ingredientName: 'onion', quantity: 1, unit: 'piece' },
          { ingredientName: 'rice', quantity: 100, unit: 'g' },
        ],
      }),
      pantry,
      BASE_PREFS
    );
    expect(result.passed).toBe(true);
    if (result.passed) {
      // 2 + 1 = 3 tomato vs 2 in pantry => shortfall of 1 => score 90
      expect(result.shortfalls).toHaveLength(1);
      expect(result.shortfalls[0].shortfall).toBe(1);
      expect(result.score.total).toBe(90);
    }
  });

  it('rejects incorrect unit with UNIT_MISMATCH', () => {
    const result = validateRecipeCandidate(
      makeCandidate({
        ingredients: [{ ingredientName: 'rice', quantity: 150, unit: 'ml' }],
      }),
      pantry,
      BASE_PREFS
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('UNIT_MISMATCH');
    }
  });

  it('rejects allergen mentioned only in step text', () => {
    const result = validateRecipeCandidate(
      makeCandidate({
        steps: ['Fry the onions in peanut oil until golden brown.'],
      }),
      pantry,
      { ...BASE_PREFS, allergies: ['peanut'] }
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('ALLERGEN_PRESENT');
    }
  });

  it('does not falsely reject negated allergen instruction in step text', () => {
    const result = validateRecipeCandidate(
      makeCandidate({
        steps: ['Cook in sunflower oil. Do not add peanuts or peanut oil.'],
      }),
      pantry,
      { ...BASE_PREFS, allergies: ['peanut'] }
    );
    expect(result.passed).toBe(true);
  });

  it('rejects empty inventory with EMPTY_INVENTORY', () => {
    const result = validateRecipeCandidate(makeCandidate(), [], BASE_PREFS);
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toEqual(['EMPTY_INVENTORY']);
    }
  });

  it('flags ambiguous Tamil alias "keerai" / "கீரை" instead of silently mapping to spinach', () => {
    expect(resolveIngredientAlias('keerai').status).toBe('ambiguous');
    expect(resolveIngredientAlias('கீரை').status).toBe('ambiguous');

    const result = validateRecipeCandidate(
      makeCandidate({
        ingredients: [{ ingredientName: 'keerai', quantity: 100, unit: 'g' }],
      }),
      pantry,
      BASE_PREFS
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('UNKNOWN_INGREDIENT');
    }
  });

  it('rejects Today ingredient appearing with zero quantity', () => {
    const result = validateRecipeCandidate(
      makeCandidate({
        ingredients: [
          { ingredientName: 'spinach', quantity: 0, unit: 'g' },
          { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
        ],
      }),
      [
        ...pantry,
        { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today' },
      ],
      BASE_PREFS
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('INVALID_QUANTITY');
      expect(result.reasonCodes).toContain('URGENT_INGREDIENT_NOT_USED');
    }
  });

  it('rejects assumed staple exceeding its configured allowance', () => {
    const result = validateRecipeCandidate(
      makeCandidate({
        ingredients: [
          { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
          { ingredientName: 'oil', quantity: 60, unit: 'ml' },
        ],
      }),
      pantry,
      { ...BASE_PREFS, assumeStaples: true }
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('STAPLE_LIMIT_EXCEEDED');
    }
  });

  it('rejects candidate declaring 4 servings', () => {
    const result = validateRecipeCandidate(
      makeCandidate({ servings: 4 }),
      pantry,
      BASE_PREFS
    );
    expect(result.passed).toBe(false);
    if (!result.passed) {
      expect(result.reasonCodes).toContain('INVALID_SERVINGS');
    }
  });
});
