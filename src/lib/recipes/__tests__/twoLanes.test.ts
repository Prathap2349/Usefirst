import { describe, expect, it, vi } from 'vitest';
import {
  AMBIGUOUS_ALIASES,
  CANONICAL_INGREDIENTS,
  getDefaultPurchaseQuantity,
  resolveIngredientAlias,
  SUPPORTED_UNITS,
} from '@/lib/ingredients/dictionary';
import {
  GeminiGeneratorFn,
  orchestrateRecipeGeneration,
} from '@/lib/recipes/orchestrator';
import { isClosestToRequest } from '@/lib/recipes/ranking';
import {
  generateRequestedDish,
  RequestedDishRawGeneratorFn,
} from '@/lib/recipes/requestedDish';
import { analyseRequest } from '@/lib/recipes/requestIntent';
import { getRecipeVisual } from '@/lib/recipes/visuals';
import { CookingPreferences, PantryItem } from '@/lib/types';

const NON_VEG_PREFS: CookingPreferences = {
  diet: 'non_vegetarian',
  allergies: [],
  excludedIngredientIds: [],
  maxCookingMinutes: 30,
  availableBurners: 2,
  assumeStaples: true,
};

describe('Dictionary validity & shopping default quantities', () => {
  it('ensures every dictionary entry is valid with unique IDs and unambiguous aliases', () => {
    const ids = new Set<string>();
    const aliasOwner = new Map<string, string>();

    for (const ing of CANONICAL_INGREDIENTS) {
      expect(ing.id.length).toBeGreaterThan(0);
      expect(ing.name.length).toBeGreaterThan(0);
      expect(ing.nameTa.length).toBeGreaterThan(0);
      expect((SUPPORTED_UNITS as readonly string[]).includes(ing.defaultUnit)).toBe(
        true
      );
      expect(ids.has(ing.id)).toBe(false);
      ids.add(ing.id);

      const keys = [
        ing.id.toLowerCase(),
        ing.name.toLowerCase(),
        ing.nameTa.toLowerCase(),
        ...ing.aliases.map((a) => a.toLowerCase().trim()),
      ];
      for (const k of keys) {
        expect(AMBIGUOUS_ALIASES[k]).toBeUndefined();
        const prev = aliasOwner.get(k);
        if (prev && prev !== ing.id) {
          throw new Error(`Alias collision for "${k}": ${prev} vs ${ing.id}`);
        }
        aliasOwner.set(k, ing.id);
      }

      const qty = getDefaultPurchaseQuantity(ing.id);
      expect(qty).toBeGreaterThan(0);
      if (ing.defaultUnit === 'g') {
        expect(qty).toBeGreaterThanOrEqual(25);
      }
    }

    expect(resolveIngredientAlias('mutton').status).toBe('matched');
    expect(resolveIngredientAlias('ஆட்டுக்கறி').status).toBe('matched');
  });
});

describe('Lane A — generateRequestedDish', () => {
  const pantry: PantryItem[] = [
    { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
    { ingredientId: 'tomato', quantity: 1, unit: 'piece', priority: 'Normal' },
  ];

  it('returns original recipe with have/short/missing/other breakdown and time/burner warnings', async () => {
    const mockRaw = vi.fn<RequestedDishRawGeneratorFn>().mockResolvedValue({
      ok: true,
      parsedJson: {
        name: 'South Indian Mutton Bone Soup',
        nameTa: 'ஆட்டுக்கறி சூப்',
        description: 'Traditional pepper-spiced mutton soup.',
        servings: 2,
        cookingMinutes: 45,
        maxConcurrentBurners: 3,
        requiredEquipment: ['pressure_cooker'],
        dietType: 'non_vegetarian',
        allergens: [],
        ingredients: [
          { ingredientName: 'mutton', quantity: 300, unit: 'g' },
          { ingredientName: 'onion', quantity: 1, unit: 'piece' },
          { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
          { ingredientName: 'black pepper', quantity: 1, unit: 'tsp' },
          { ingredientName: 'exotic_herb_x', quantity: 1, unit: 'tsp' },
        ],
        steps: ['Pressure cook mutton with spices and serve hot.'],
      },
    });

    const res = await generateRequestedDish({
      freeTextRequest: 'mutton soup',
      pantry,
      preferences: NON_VEG_PREFS,
      rawGenerator: mockRaw,
    });

    expect(res.status).toBe('ok');
    expect(res.recipe?.name).toBe('South Indian Mutton Bone Soup');
    expect(res.warnings).toHaveLength(2);
    expect(res.ingredientStatus.find((i) => i.canonicalId === 'onion')?.status).toBe(
      'have'
    );
    expect(res.ingredientStatus.find((i) => i.canonicalId === 'tomato')?.status).toBe(
      'short'
    );
    expect(res.ingredientStatus.find((i) => i.canonicalId === 'mutton')?.status).toBe(
      'missing'
    );
    expect(
      res.ingredientStatus.find((i) => i.ingredientName === 'exotic_herb_x')?.status
    ).toBe('other');
  });

  it('blocks Lane A when user diet is vegetarian and recipe is non-vegetarian', async () => {
    const mockRaw = vi.fn<RequestedDishRawGeneratorFn>().mockResolvedValue({
      ok: true,
      parsedJson: {
        name: 'Mutton Soup',
        description: 'Traditional soup.',
        servings: 2,
        cookingMinutes: 25,
        maxConcurrentBurners: 1,
        requiredEquipment: ['pot'],
        dietType: 'non_vegetarian',
        allergens: [],
        ingredients: [{ ingredientName: 'mutton', quantity: 250, unit: 'g' }],
        steps: ['Simmer mutton with spices.'],
      },
    });

    const res = await generateRequestedDish({
      freeTextRequest: 'mutton soup',
      pantry,
      preferences: { ...NON_VEG_PREFS, diet: 'vegetarian' },
      rawGenerator: mockRaw,
    });

    expect(res.status).toBe('blocked');
    expect(res.recipe).toBeUndefined();
    expect(res.blockReason).toContain('vegetarian');
  });

  it('blocks Lane A when an excluded allergen appears in ingredients or steps', async () => {
    const mockRaw = vi.fn<RequestedDishRawGeneratorFn>().mockResolvedValue({
      ok: true,
      parsedJson: {
        name: 'Peanut Masala Soup',
        description: 'Nutty spiced soup.',
        servings: 2,
        cookingMinutes: 20,
        maxConcurrentBurners: 1,
        requiredEquipment: ['pot'],
        dietType: 'vegetarian',
        allergens: ['peanut'],
        ingredients: [{ ingredientName: 'tomato', quantity: 2, unit: 'piece' }],
        steps: ['Garnish with crushed peanuts before serving.'],
      },
    });

    const res = await generateRequestedDish({
      freeTextRequest: 'tomato soup',
      pantry,
      preferences: { ...NON_VEG_PREFS, allergies: ['peanut'] },
      rawGenerator: mockRaw,
    });

    expect(res.status).toBe('blocked');
    expect(res.recipe).toBeUndefined();
  });
});

describe('Badge logic & Visuals', () => {
  it('never marks generic word "soup" alone as Closest to your request', () => {
    const intent = analyseRequest({
      freeTextRequest: 'mutton soup',
      pantry: [],
      preferences: NON_VEG_PREFS,
    });

    expect(
      isClosestToRequest(
        {
          name: 'Potato Soup',
          description: 'Simple potato soup.',
          servings: 2,
          cookingMinutes: 20,
          maxConcurrentBurners: 1,
          requiredEquipment: ['pot'],
          ingredients: [{ ingredientName: 'potato', quantity: 2, unit: 'piece' }],
          steps: ['Boil potato.'],
        },
        intent
      )
    ).toBe(false);

    expect(
      isClosestToRequest(
        {
          name: 'Pepper Mutton Soup',
          description: 'Authentic mutton soup.',
          servings: 2,
          cookingMinutes: 30,
          maxConcurrentBurners: 1,
          requiredEquipment: ['pot'],
          ingredients: [{ ingredientName: 'mutton', quantity: 250, unit: 'g' }],
          steps: ['Boil mutton.'],
        },
        intent
      )
    ).toBe(true);
  });

  it('returns null photo for unmapped dishes like Mutton Soup instead of misleading egg/potato photos', () => {
    expect(getRecipeVisual('Mutton Soup').src).toBeNull();
    expect(getRecipeVisual('Curd Rice with Tempering').src).toBe(
      '/images/recipe-curd-rice.webp'
    );
  });
});

describe('Orchestrator lanes', () => {
  it('runs only Lane A when lane="requested" and leaves generic Lane B unchanged', async () => {
    const pantry: PantryItem[] = [
      { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Normal' },
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];

    const mockLaneB = vi.fn<GeminiGeneratorFn>();
    const mockLaneA = vi.fn<RequestedDishRawGeneratorFn>().mockResolvedValue({
      ok: true,
      parsedJson: {
        name: 'Mutton Soup',
        description: 'Authentic soup.',
        servings: 2,
        cookingMinutes: 30,
        maxConcurrentBurners: 1,
        requiredEquipment: ['pressure_cooker'],
        dietType: 'non_vegetarian',
        allergens: [],
        ingredients: [{ ingredientName: 'mutton', quantity: 300, unit: 'g' }],
        steps: ['Cook mutton with pepper.'],
      },
    });

    const laneARes = await orchestrateRecipeGeneration({
      pantry,
      preferences: NON_VEG_PREFS,
      freeTextRequest: 'mutton soup',
      lane: 'requested',
      generator: mockLaneB,
      requestedDishGenerator: mockLaneA,
      aiConfigured: true,
    });

    expect(mockLaneB).not.toHaveBeenCalled();
    expect(laneARes.requestedDish?.status).toBe('ok');
    expect(laneARes.requestedDish?.recipe?.name).toBe('Mutton Soup');

    const mockGenericB = vi.fn<GeminiGeneratorFn>().mockResolvedValue({
      ok: true,
      candidates: [
        {
          name: 'Potato Tomato Sabzi',
          description: 'Quick sabzi.',
          servings: 2,
          cookingMinutes: 15,
          maxConcurrentBurners: 1,
          requiredEquipment: ['pan'],
          ingredients: [
            { ingredientName: 'potato', quantity: 2, unit: 'piece' },
            { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
          ],
          steps: ['Cook potato and tomato.'],
        },
      ],
    });

    const genericRes = await orchestrateRecipeGeneration({
      pantry,
      preferences: NON_VEG_PREFS,
      freeTextRequest: 'Quick Breakfast',
      lane: 'pantry',
      generator: mockGenericB,
      aiConfigured: true,
    });

    expect(genericRes.requestedDish).toBeUndefined();
    expect(genericRes.accepted[0].validation.score.total).toBe(100);
    expect(genericRes.accepted[0].isClosestToRequest).toBe(false);
  });
});
