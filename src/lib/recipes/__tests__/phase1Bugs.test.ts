import { describe, expect, it, vi } from 'vitest';
import { callAiJsonWithFailover } from '@/lib/recipes/aiProvider';
import { DEFAULT_MASALA_BOX_IDS, DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { PantryItem } from '@/lib/types';
import { findAllergensInSteps } from '@/lib/validator/allergens';
import { validateRecipeCandidate } from '@/lib/validator/engine';

const BASE_PANTRY: PantryItem[] = [
  { ingredientId: 'tomato', quantity: 3, unit: 'piece', priority: 'Today' },
  { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
];

describe('Phase 1 — My masala box', () => {
  it('counts ticked masala box spices as available within per-recipe limits', () => {
    const candidate = {
      name: 'Spiced Tomato Rice',
      description: 'Fragrant rice cooked with tomatoes and spices.',
      servings: 2,
      cookingMinutes: 25,
      maxConcurrentBurners: 1,
      requiredEquipment: ['Pan'],
      ingredients: [
        { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
        { ingredientName: 'onion', quantity: 1, unit: 'piece' },
        { ingredientName: 'rice', quantity: 200, unit: 'g' },
        { ingredientName: 'mustard_seeds', quantity: 5, unit: 'g' },
        { ingredientName: 'turmeric_powder', quantity: 3, unit: 'g' },
        { ingredientName: 'chilli_powder', quantity: 5, unit: 'g' },
        { ingredientName: 'garam_masala', quantity: 5, unit: 'g' },
      ],
      steps: ['Temper mustard seeds, saute onion and tomato with spices, cook rice.'],
    };

    const withMasalaBox = validateRecipeCandidate(candidate, BASE_PANTRY, {
      ...DEFAULT_PREFERENCES,
      masalaBox: [...DEFAULT_MASALA_BOX_IDS],
    });
    expect(withMasalaBox.passed).toBe(true);

    const withoutMasalaBox = validateRecipeCandidate(candidate, BASE_PANTRY, {
      ...DEFAULT_PREFERENCES,
      masalaBox: [],
    });
    expect(withoutMasalaBox.passed).toBe(false);
    if (!withoutMasalaBox.passed) {
      expect(withoutMasalaBox.reasonCodes).toContain('TOO_MANY_MISSING');
    }
  });

  it('still blocks masala box items that are in excludedIngredientIds', () => {
    const candidate = {
      name: 'Spiced Tomato Rice',
      description: 'Fragrant rice.',
      servings: 2,
      cookingMinutes: 25,
      maxConcurrentBurners: 1,
      requiredEquipment: ['Pan'],
      ingredients: [
        { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
        { ingredientName: 'rice', quantity: 200, unit: 'g' },
        { ingredientName: 'garam_masala', quantity: 5, unit: 'g' },
      ],
      steps: ['Cook rice with tomato and garam masala.'],
    };

    const res = validateRecipeCandidate(candidate, BASE_PANTRY, {
      ...DEFAULT_PREFERENCES,
      masalaBox: ['garam_masala'],
      excludedIngredientIds: ['garam_masala'],
    });
    expect(res.passed).toBe(false);
    if (!res.passed) {
      expect(res.reasonCodes).toContain('EXCLUDED_INGREDIENT');
    }
  });
});

describe('Phase 1 — Milk allergy false positives & real dairy blocking', () => {
  it('allows coconut milk and peanut butter under milk allergy', () => {
    const stepHits = findAllergensInSteps(
      ['Pour coconut milk into the pan.', 'Whisk in 1 tbsp peanut butter.'],
      ['milk']
    );
    expect(stepHits).toHaveLength(0);

    const candidate = {
      name: 'Coconut Milk Tomato Curry',
      description: 'Dairy-free curry.',
      servings: 2,
      cookingMinutes: 20,
      maxConcurrentBurners: 1,
      requiredEquipment: ['Pan'],
      ingredients: [
        { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
        { ingredientName: 'coconut_milk', quantity: 100, unit: 'ml' },
        { ingredientName: 'peanut_butter', quantity: 20, unit: 'g' },
      ],
      steps: ['Simmer tomatoes in coconut milk and stir in peanut butter.'],
    };

    const pantry: PantryItem[] = [
      ...BASE_PANTRY,
      { ingredientId: 'coconut_milk', quantity: 200, unit: 'ml', priority: 'Normal' },
      { ingredientId: 'peanut_butter', quantity: 50, unit: 'g', priority: 'Normal' },
    ];

    const res = validateRecipeCandidate(candidate, pantry, {
      ...DEFAULT_PREFERENCES,
      allergies: ['milk'],
    });
    expect(res.passed).toBe(true);
  });

  it('blocks peanut butter under peanut allergy and blocks real dairy under milk allergy', () => {
    const peanutHits = findAllergensInSteps(
      ['Whisk in peanut butter.'],
      ['peanut']
    );
    expect(peanutHits).toHaveLength(1);
    expect(peanutHits[0].allergen).toBe('peanut');

    for (const dairy of ['milk', 'butter', 'ghee', 'paneer', 'curd']) {
      const dairyHits = findAllergensInSteps([`Add ${dairy} and simmer.`], ['milk']);
      expect(dairyHits.length).toBeGreaterThan(0);
    }
  });
});

describe('Phase 1 — 20-second budget & Groq reserve', () => {
  it('reserves budget for Groq when Gemini fails and aborts when budget is exhausted', async () => {
    const geminiCaller = vi.fn().mockResolvedValue({
      ok: false,
      errorCode: 'TIMEOUT' as const,
      errorMessage: 'Timed out',
    });
    const groqCaller = vi.fn().mockResolvedValue({
      ok: true,
      parsedJson: { ok: true },
    });

    const deadlineMs = Date.now() + 20_000;
    const res = await callAiJsonWithFailover({
      prompt: 'test',
      geminiResponseSchema: {},
      deadlineMs,
      geminiCaller,
      groqCaller,
    });

    expect(res.ok).toBe(true);
    expect(res.provider).toBe('groq');
    expect(geminiCaller).toHaveBeenCalledTimes(1);
    expect(groqCaller).toHaveBeenCalledTimes(1);
    // Gemini's timeout must leave >= 6000ms for Groq
    const geminiArg = geminiCaller.mock.calls[0][0] as { timeoutMs?: number };
    expect(geminiArg.timeoutMs).toBeLessThanOrEqual(14_000);

    // Exhausted deadline returns TIMEOUT immediately without calling either provider
    const geminiCaller2 = vi.fn();
    const expired = await callAiJsonWithFailover({
      prompt: 'test',
      geminiResponseSchema: {},
      deadlineMs: Date.now() + 500,
      geminiCaller: geminiCaller2,
    });
    expect(expired.ok).toBe(false);
    expect(expired.errorCode).toBe('TIMEOUT');
    expect(geminiCaller2).not.toHaveBeenCalled();
  });
});
