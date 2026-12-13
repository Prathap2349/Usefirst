/**
 * Repairs only safe, mechanical unit/serving mistakes on a raw AI recipe candidate
 * before re-validating. Never modifies diet, allergens, or unknown ingredients.
 */
export function repairSafeRecipeCandidate(rawCandidate: unknown): unknown {
  if (typeof rawCandidate !== 'object' || rawCandidate === null) {
    return rawCandidate;
  }

  const obj = rawCandidate as Record<string, unknown>;
  const rawServings = obj.servings;
  const scaleFactor =
    typeof rawServings === 'number' &&
    Number.isFinite(rawServings) &&
    rawServings > 0 &&
    rawServings !== 2
      ? 2 / rawServings
      : 1;

  const rawIngredients = Array.isArray(obj.ingredients) ? obj.ingredients : null;
  if (!rawIngredients) {
    return scaleFactor !== 1 ? { ...obj, servings: 2 } : rawCandidate;
  }

  const repairedIngredients = rawIngredients.map((item) => {
    if (typeof item !== 'object' || item === null) return item;
    const ing = item as Record<string, unknown>;
    let quantity = typeof ing.quantity === 'number' ? ing.quantity : Number(ing.quantity);
    let unit = typeof ing.unit === 'string' ? ing.unit.trim().toLowerCase() : '';

    if (unit === 'kg' || unit === 'kilogram' || unit === 'kilograms') {
      unit = 'g';
      if (Number.isFinite(quantity)) quantity *= 1000;
    } else if (
      unit === 'l' ||
      unit === 'lt' ||
      unit === 'ltr' ||
      unit === 'litre' ||
      unit === 'litres' ||
      unit === 'liter' ||
      unit === 'liters'
    ) {
      unit = 'ml';
      if (Number.isFinite(quantity)) quantity *= 1000;
    } else if (unit === 'gm' || unit === 'gms' || unit === 'gram' || unit === 'grams') {
      unit = 'g';
    } else if (
      unit === 'pieces' ||
      unit === 'pcs' ||
      unit === 'pc' ||
      unit === 'nos' ||
      unit === 'no'
    ) {
      unit = 'piece';
    }

    if (Number.isFinite(quantity) && quantity > 0) {
      quantity = quantity * scaleFactor;
      quantity =
        unit === 'piece'
          ? Math.max(1, Math.round(quantity * 2) / 2)
          : Math.max(0.5, Math.round(quantity * 10) / 10);
    }

    return {
      ...ing,
      quantity,
      unit: unit || ing.unit,
    };
  });

  return {
    ...obj,
    servings:
      typeof rawServings === 'number' && Number.isFinite(rawServings) && rawServings > 0
        ? 2
        : rawServings,
    ingredients: repairedIngredients,
  };
}
