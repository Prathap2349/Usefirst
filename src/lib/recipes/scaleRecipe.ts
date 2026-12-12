import { RecipeCandidate } from '@/lib/types';

export const SERVING_MULTIPLIER_OPTIONS = [2, 3, 4, 6] as const;

export function scaleIngredientQuantity(
  quantity: number,
  targetServings: number,
  baseServings: number = 2
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return quantity;
  if (!Number.isFinite(targetServings) || targetServings <= 0 || baseServings <= 0) {
    return quantity;
  }
  const scaled = (quantity * targetServings) / baseServings;
  return Number(scaled.toFixed(2));
}

/**
 * Scales a validated 2-serving recipe for display and Cooking Mode.
 * Always runs AFTER deterministic 2-serving backend validation.
 */
export function scaleRecipeForDisplay(
  recipe: RecipeCandidate,
  targetServings: number
): RecipeCandidate {
  const base = recipe.servings > 0 ? recipe.servings : 2;
  if (targetServings === base) return recipe;

  return {
    ...recipe,
    servings: targetServings,
    ingredients: recipe.ingredients.map((ing) => ({
      ...ing,
      quantity: scaleIngredientQuantity(ing.quantity, targetServings, base),
    })),
  };
}
