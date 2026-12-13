import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import {
  CookingPreferences,
  PantryItem,
  RecipeCandidate,
  ValidationResult,
} from '@/lib/types';
import { validateRecipeCandidate } from '@/lib/validator/engine';

export type RecipeTweakType =
  | 'less_spicy'
  | 'no_onion_garlic'
  | 'kid_friendly'
  | 'use_leftover_rice';

const SPICY_IDS = new Set([
  'chilli_powder',
  'green_chilli',
  'dry_red_chilli',
  'black_pepper',
]);

const ONION_GARLIC_IDS = new Set(['onion', 'shallots', 'garlic']);

/**
 * Applies a one-tap culinary tweak and re-validates the resulting candidate
 * through the deterministic validator so safety, allergy, and pantry rules hold.
 */
export function applyRecipeTweak(
  candidate: RecipeCandidate,
  tweak: RecipeTweakType,
  pantry: PantryItem[],
  preferences: CookingPreferences
): { candidate: RecipeCandidate; validation: ValidationResult } {
  const next: RecipeCandidate = {
    ...candidate,
    ingredients: candidate.ingredients.map((i) => ({ ...i })),
    steps: [...candidate.steps],
  };

  if (tweak === 'less_spicy') {
    next.ingredients = next.ingredients
      .map((ing) => {
        const res = resolveIngredientAlias(ing.ingredientName);
        if (res.status === 'matched' && SPICY_IDS.has(res.ingredient.id)) {
          const reduced =
            ing.unit === 'piece'
              ? Math.max(1, Math.floor(ing.quantity / 2))
              : Math.max(1, Math.round((ing.quantity / 2) * 10) / 10);
          return { ...ing, quantity: reduced };
        }
        return ing;
      })
      .filter((ing) => ing.quantity > 0);
    next.description = `${candidate.description} (Adjusted for milder heat.)`;
    next.steps = [
      ...next.steps,
      'Adjust chilli/pepper to taste for a milder finish.',
    ];
  } else if (tweak === 'no_onion_garlic') {
    const filtered = next.ingredients.filter((ing) => {
      const res = resolveIngredientAlias(ing.ingredientName);
      return !(res.status === 'matched' && ONION_GARLIC_IDS.has(res.ingredient.id));
    });
    next.ingredients =
      filtered.length > 0 ? filtered : next.ingredients;
    next.description = `${candidate.description} (Prepared without onion or garlic.)`;
    next.steps = next.steps.map((s) =>
      s
        .replace(/\bonions?\b/gi, 'spices')
        .replace(/\bgarlic\b/gi, 'ginger/spices')
    );
  } else if (tweak === 'kid_friendly') {
    const mild = next.ingredients.filter((ing) => {
      const res = resolveIngredientAlias(ing.ingredientName);
      if (res.status !== 'matched') return true;
      return (
        res.ingredient.id !== 'green_chilli' &&
        res.ingredient.id !== 'dry_red_chilli'
      );
    });
    next.ingredients = (mild.length > 0 ? mild : next.ingredients).map((ing) => {
      const res = resolveIngredientAlias(ing.ingredientName);
      if (
        res.status === 'matched' &&
        (res.ingredient.id === 'chilli_powder' ||
          res.ingredient.id === 'black_pepper')
      ) {
        return { ...ing, quantity: Math.max(1, Math.round(ing.quantity * 0.4)) };
      }
      return ing;
    });
    next.description = `${candidate.description} (Mild, kid-friendly version.)`;
    next.steps = [
      ...next.steps,
      'Keep spice mild and cut ingredients into bite-sized pieces.',
    ];
  } else if (tweak === 'use_leftover_rice') {
    const hasRice = next.ingredients.some((ing) => {
      const res = resolveIngredientAlias(ing.ingredientName);
      return res.status === 'matched' && res.ingredient.id === 'rice';
    });
    if (!hasRice) {
      next.ingredients.push({
        ingredientName: 'Rice',
        quantity: 200,
        unit: 'g',
      });
    }
    next.cookingMinutes = Math.min(next.cookingMinutes, 20);
    next.description = `${candidate.description} (Adapted to toss with cooked leftover rice.)`;
    next.steps = [
      ...next.steps,
      'Fluff cooked leftover rice and toss gently into the pan until heated through.',
    ];
  }

  const validation = validateRecipeCandidate(next, pantry, preferences);
  return { candidate: next, validation };
}
