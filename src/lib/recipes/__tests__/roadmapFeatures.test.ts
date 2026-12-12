import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { POST as assistantPost } from '@/app/api/assistant/route';
import {
  formatExpiryCountdown,
  getDaysUntilExpiry,
  getExpiringSoonItems,
} from '@/lib/pantry/expiry';
import {
  scaleIngredientQuantity,
  scaleRecipeForDisplay,
} from '@/lib/recipes/scaleRecipe';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { sanitizeCloudKitchenState } from '@/lib/supabase/sanitizeCloud';
import { CloudKitchenState } from '@/lib/supabase/sync';
import { PantryItem, RecipeCandidate } from '@/lib/types';

describe('Roadmap Phases 1-3 features', () => {
  it('computes expiry countdown and filters expiring items within 3 days', () => {
    const fixedNow = new Date(2026, 11, 12); // Dec 12, 2026
    expect(getDaysUntilExpiry('2026-12-12', fixedNow)).toBe(0);
    expect(getDaysUntilExpiry('2026-12-14', fixedNow)).toBe(2);
    expect(getDaysUntilExpiry('2026-12-20', fixedNow)).toBe(8);
    expect(getDaysUntilExpiry('invalid', fixedNow)).toBeNull();
    expect(formatExpiryCountdown(0)).toBe('Today');
    expect(formatExpiryCountdown(1)).toBe('Tomorrow');

    const pantry: PantryItem[] = [
      { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today', expiryDate: '2026-12-13' },
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal', expiryDate: '2026-12-22' },
      { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
    ];

    const soon = getExpiringSoonItems(pantry, 3, fixedNow);
    expect(soon).toHaveLength(1);
    expect(soon[0].item.ingredientId).toBe('spinach');
    expect(soon[0].daysLeft).toBe(1);
  });

  it('scales validated 2-serving recipe quantities proportionally without mutating original', () => {
    expect(scaleIngredientQuantity(100, 4, 2)).toBe(200);
    expect(scaleIngredientQuantity(1, 3, 2)).toBe(1.5);

    const base: RecipeCandidate = {
      name: 'Jeera Aloo',
      description: 'Potato fry',
      servings: 2,
      cookingMinutes: 15,
      maxConcurrentBurners: 1,
      requiredEquipment: ['pan'],
      ingredients: [
        { ingredientName: 'potato', quantity: 2, unit: 'piece' },
        { ingredientName: 'oil', quantity: 15, unit: 'ml' },
      ],
      steps: ['Cook potatoes.'],
    };

    const scaled = scaleRecipeForDisplay(base, 6);
    expect(scaled.servings).toBe(6);
    expect(scaled.ingredients[0].quantity).toBe(6);
    expect(scaled.ingredients[1].quantity).toBe(45);
    expect(base.servings).toBe(2);
  });

  it('sanitizes malformed cloud JSONB fields on pull', () => {
    const raw = {
      user_id: 'u1',
      pantry: [
        { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Today' },
        { ingredientId: '', quantity: -5, unit: 'invalid' },
      ],
      preferences: 'bad-prefs',
      saved_recipes: [],
      history: [{ id: 'h1', recipeName: 'Dal', generatedAt: '2026-12-12T00:00:00Z' }, null],
      shopping_list: [{ id: 's1', name: 'Tomato', quantity: 2, unit: 'piece', category: 'veg', purchased: false, addedAt: '2026-12-12' }, { bad: true }],
      meal_plan: [{ id: 'm1', day: 'InvalidDay', slot: 'lunch', recipeName: 'X', completed: false, addedAt: '2026' }],
      activity_log: [],
      theme_mode: 'neon-pink',
      version: 2,
      updated_at: '2026-12-12T00:00:00Z',
    } as unknown as CloudKitchenState;

    const clean = sanitizeCloudKitchenState(raw);
    expect(clean.pantry).toHaveLength(1);
    expect(clean.preferences).toEqual(DEFAULT_PREFERENCES);
    expect(clean.history).toHaveLength(1);
    expect(clean.shopping_list).toHaveLength(1);
    expect(clean.meal_plan).toHaveLength(0);
    expect(clean.theme_mode).toBe('system');
  });

  it('/api/assistant rejects invalid input and falls back safely when AI keys are absent', async () => {
    const badReq = new NextRequest('http://localhost:3000/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'a', pantry: [], preferences: DEFAULT_PREFERENCES }),
    });
    const badRes = await assistantPost(badReq);
    expect(badRes.status).toBe(400);

    const prevGem = process.env.GEMINI_API_KEY;
    const prevGroq = process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;

    try {
      const okReq = new NextRequest('http://localhost:3000/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: 'What should I use first?',
          pantry: [
            { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today' },
          ],
          preferences: DEFAULT_PREFERENCES,
        }),
      });
      const okRes = await assistantPost(okReq);
      expect(okRes.status).toBe(200);
      const json = (await okRes.json()) as { ok: boolean; reply: string; provider: string };
      expect(json.ok).toBe(true);
      expect(json.reply).toContain('Spinach');
      expect(json.provider).toBe('fallback');
    } finally {
      if (prevGem) process.env.GEMINI_API_KEY = prevGem;
      if (prevGroq) process.env.GROQ_API_KEY = prevGroq;
    }
  });
});
