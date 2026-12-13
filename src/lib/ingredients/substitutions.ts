import {
  INGREDIENT_BY_ID,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import {
  CanonicalIngredient,
  CookingPreferences,
  PantryItem,
} from '@/lib/types';

interface SubstitutionRule {
  substituteId: string;
  ratio: number;
  note: string;
}

export interface SubstitutionSuggestion {
  substituteId: string;
  name: string;
  nameTa: string;
  suggestedQuantity: number;
  unit: string;
  note: string;
  inPantry: boolean;
  pantryQuantity?: number;
}

const SUBSTITUTION_MAP: Record<string, SubstitutionRule[]> = {
  curd: [
    {
      substituteId: 'lemon',
      ratio: 0.02,
      note: 'Use lemon juice for tanginess in marinades or gravies (lighter body).',
    },
    {
      substituteId: 'coconut_milk',
      ratio: 1,
      note: 'Gives a creamy, dairy-free finish with mild sweetness.',
    },
    {
      substituteId: 'tomato',
      ratio: 0.015,
      note: 'Finely chopped or pureed tomato adds acidity and body to curries.',
    },
  ],
  paneer: [
    {
      substituteId: 'tofu',
      ratio: 1,
      note: 'Press firm tofu dry; absorbs spices similarly with a softer texture.',
    },
    {
      substituteId: 'potato',
      ratio: 0.015,
      note: 'Diced boiled or pan-seared potato works well in dry sabzis and curries.',
    },
    {
      substituteId: 'mushroom',
      ratio: 1,
      note: 'Adds meaty bite in masala gravies.',
    },
  ],
  tofu: [
    {
      substituteId: 'paneer',
      ratio: 1,
      note: 'Richer dairy texture; browns faster in a pan.',
    },
    {
      substituteId: 'mushroom',
      ratio: 1,
      note: 'Savory texture for stir-fries and curries.',
    },
  ],
  ghee: [
    {
      substituteId: 'butter',
      ratio: 1,
      note: 'Similar richness; add a drop of oil to prevent browning too fast.',
    },
    {
      substituteId: 'oil',
      ratio: 1,
      note: 'Neutral cooking oil works for tempering without dairy.',
    },
    {
      substituteId: 'coconut_oil',
      ratio: 1,
      note: 'Aromatic South Indian tempering alternative.',
    },
  ],
  butter: [
    {
      substituteId: 'ghee',
      ratio: 0.85,
      note: 'Nuttier aroma and higher smoke point.',
    },
    {
      substituteId: 'oil',
      ratio: 0.85,
      note: 'Dairy-free neutral fat for sauteing.',
    },
  ],
  cream: [
    {
      substituteId: 'coconut_milk',
      ratio: 1,
      note: 'Dairy-free richness with subtle coconut flavor.',
    },
    {
      substituteId: 'cashew',
      ratio: 0.3,
      note: 'Soak and blend cashews with water for silky restaurant-style gravy.',
    },
    {
      substituteId: 'milk',
      ratio: 1,
      note: 'Lighter consistency; simmer slightly longer to thicken.',
    },
  ],
  coconut_milk: [
    {
      substituteId: 'cream',
      ratio: 0.75,
      note: 'Rich dairy cream; omit if avoiding milk.',
    },
    {
      substituteId: 'cashew',
      ratio: 0.25,
      note: 'Blended cashew paste adds similar creaminess.',
    },
  ],
  shallots: [
    {
      substituteId: 'onion',
      ratio: 0.015,
      note: 'Regular onion is slightly milder; saute a minute longer.',
    },
  ],
  onion: [
    {
      substituteId: 'shallots',
      ratio: 60,
      note: 'Sweeter, deeper flavor — great for sambar and South Indian gravies.',
    },
  ],
  tomato: [
    {
      substituteId: 'tamarind',
      ratio: 5,
      note: 'Adds tanginess to rasam, sambar, and curries without sweetness.',
    },
    {
      substituteId: 'curd',
      ratio: 50,
      note: 'Adds mild tang and creamy gravy base.',
    },
    {
      substituteId: 'lemon',
      ratio: 0.5,
      note: 'Finish with lemon juice for brightness.',
    },
  ],
  tamarind: [
    {
      substituteId: 'lemon',
      ratio: 0.1,
      note: 'Brighter citrus tang; add off the heat.',
    },
    {
      substituteId: 'tomato',
      ratio: 0.1,
      note: 'Milder acidity and thicker gravy.',
    },
  ],
  lemon: [
    {
      substituteId: 'tamarind',
      ratio: 10,
      note: 'Deeper, earthier sourness suited to South Indian dishes.',
    },
    {
      substituteId: 'tomato',
      ratio: 1,
      note: 'Adds gentle acidity while cooking.',
    },
  ],
  spinach: [
    {
      substituteId: 'fenugreek_leaves',
      ratio: 0.5,
      note: 'Stronger aromatic bitterness; use half the quantity.',
    },
    {
      substituteId: 'cabbage',
      ratio: 1,
      note: 'Crisper texture for poriyal and stir-fries.',
    },
  ],
  toor_dal: [
    {
      substituteId: 'moong_dal',
      ratio: 1,
      note: 'Cooks faster and makes a lighter, creamier dal.',
    },
    {
      substituteId: 'masoor_dal',
      ratio: 1,
      note: 'Quick-cooking red lentils with earthy flavor.',
    },
  ],
  moong_dal: [
    {
      substituteId: 'masoor_dal',
      ratio: 1,
      note: 'Similar cooking time and soft texture.',
    },
    {
      substituteId: 'toor_dal',
      ratio: 1,
      note: 'Slightly firmer; pressure cook 1-2 extra whistles.',
    },
  ],
  coriander_leaves: [
    {
      substituteId: 'mint_leaves',
      ratio: 0.6,
      note: 'Cooler, sharper herbal finish.',
    },
    {
      substituteId: 'curry_leaves',
      ratio: 0.5,
      note: 'Temper in oil for aromatic South Indian finish.',
    },
  ],
  green_chilli: [
    {
      substituteId: 'dry_red_chilli',
      ratio: 1,
      note: 'Smokier heat; temper in hot oil.',
    },
    {
      substituteId: 'chilli_powder',
      ratio: 3,
      note: 'Add with spices; adjust to spice tolerance.',
    },
    {
      substituteId: 'black_pepper',
      ratio: 3,
      note: 'Warm peppery heat instead of sharp chilli bite.',
    },
  ],
  garam_masala: [
    {
      substituteId: 'coriander_powder',
      ratio: 1,
      note: 'Milder warmth; pair with a pinch of black pepper or cinnamon.',
    },
    {
      substituteId: 'sambar_powder',
      ratio: 1,
      note: 'Adds roasted spice depth with South Indian notes.',
    },
  ],
  cashew: [
    {
      substituteId: 'peanut',
      ratio: 1,
      note: 'Roasted peanuts add nutty richness at lower cost (check nut allergies).',
    },
  ],
};

function isIngredientAllowed(
  ing: CanonicalIngredient,
  preferences: CookingPreferences
): boolean {
  if (preferences.excludedIngredientIds.includes(ing.id)) return false;

  if (preferences.diet === 'vegetarian' && ing.dietClassification !== 'vegetarian') {
    return false;
  }
  if (preferences.diet === 'egg' && ing.dietClassification === 'non_vegetarian') {
    return false;
  }

  for (const allergen of ing.allergens) {
    if (preferences.allergies.includes(allergen)) return false;
  }
  return true;
}

/**
 * Deterministically returns dietary- and allergy-safe ingredient substitutions,
 * prioritizing substitutes already available in the user's pantry.
 */
export function getIngredientSubstitutions(
  ingredientNameOrId: string,
  requiredQuantity: number,
  pantry: PantryItem[],
  preferences: CookingPreferences
): SubstitutionSuggestion[] {
  const direct = INGREDIENT_BY_ID.get(ingredientNameOrId);
  const resolved = direct
    ? { status: 'matched' as const, ingredient: direct }
    : resolveIngredientAlias(ingredientNameOrId);

  if (resolved.status !== 'matched') return [];

  const rules = SUBSTITUTION_MAP[resolved.ingredient.id];
  if (!rules || rules.length === 0) return [];

  const pantryMap = new Map(pantry.map((p) => [p.ingredientId, p]));
  const suggestions: SubstitutionSuggestion[] = [];

  for (const rule of rules) {
    const subIng = INGREDIENT_BY_ID.get(rule.substituteId);
    if (!subIng) continue;
    if (!isIngredientAllowed(subIng, preferences)) continue;

    const pantryItem = pantryMap.get(subIng.id);
    const baseQty = Number.isFinite(requiredQuantity) && requiredQuantity > 0 ? requiredQuantity : 1;
    const rawQty = baseQty * rule.ratio;
    const suggestedQuantity =
      subIng.defaultUnit === 'piece'
        ? Math.max(1, Math.round(rawQty))
        : Math.max(1, Math.round(rawQty * 10) / 10);

    suggestions.push({
      substituteId: subIng.id,
      name: subIng.name,
      nameTa: subIng.nameTa,
      suggestedQuantity,
      unit: subIng.defaultUnit,
      note: rule.note,
      inPantry: Boolean(pantryItem && pantryItem.quantity > 0),
      pantryQuantity: pantryItem?.quantity,
    });
  }

  // Show substitutes already in the user's pantry first
  suggestions.sort((a, b) => Number(b.inPantry) - Number(a.inPantry));
  return suggestions;
}
