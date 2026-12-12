import {
  INGREDIENT_BY_ID,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import {
  CanonicalIngredient,
  CookingPreferences,
  PantryItem,
  RequestAnalysis,
  Unit,
} from '@/lib/types';

export const GENERIC_QUICK_PROMPTS: string[] = [
  'surprise me',
  'quick breakfast',
  'lunch ideas',
  'dinner ideas',
  'snacks',
  'something different',
  'use my today ingredients',
  'surprise me with a practical recipe using my pantry and preferences.',
  'suggest a quick indian breakfast using my pantry.',
  'suggest comforting indian lunch ideas using what i have.',
  'suggest practical indian dinner recipes using my pantry.',
  'suggest light indian snacks using my pantry ingredients.',
  'suggest a creative indian home-style twist using my ingredients.',
  'prioritize using all ingredients marked today in delicious dishes.',
];

const STOP_WORDS = new Set([
  'with',
  'and',
  'using',
  'make',
  'want',
  'cook',
  'recipe',
  'recipes',
  'some',
  'please',
  'a',
  'an',
  'the',
  'i',
  'to',
  'for',
  'in',
  'of',
  'on',
  'my',
  'me',
  'dish',
  'dishes',
  'style',
  'home',
  'new',
  'tasty',
  'boiled',
  'fried',
  'cooked',
  'steamed',
]);

export interface RequestIntent {
  kind: 'generic' | 'specific';
  rawText: string;
  requestedIngredientIds: string[];
  dishKeywords: string[];
  missingFromPantry: {
    ingredientId: string;
    name: string;
    nameTa?: string;
    unit: Unit;
  }[];
  conflicts: string[];
  feasible: boolean;
  message?: string;
}

function tokenizePreservingUnicode(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function isDietCompatible(
  pref: CookingPreferences['diet'],
  ingredientDiet: CanonicalIngredient['dietClassification']
): boolean {
  if (pref === 'vegetarian') {
    return ingredientDiet === 'vegetarian';
  }
  if (pref === 'egg') {
    return ingredientDiet === 'vegetarian' || ingredientDiet === 'egg';
  }
  return true;
}

function formatIngredientLabel(ing: CanonicalIngredient): string {
  return ing.nameTa ? `${ing.name} (${ing.nameTa})` : ing.name;
}

function formatListEnglish(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function analyseRequest(params: {
  freeTextRequest: string;
  pantry: PantryItem[];
  preferences: CookingPreferences;
}): RequestIntent {
  const { freeTextRequest, pantry, preferences } = params;
  const trimmed = freeTextRequest.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed || GENERIC_QUICK_PROMPTS.includes(lower)) {
    return {
      kind: 'generic',
      rawText: trimmed,
      requestedIngredientIds: [],
      dishKeywords: [],
      missingFromPantry: [],
      conflicts: [],
      feasible: true,
    };
  }

  const tokens = tokenizePreservingUnicode(trimmed);
  const matchedIds: string[] = [];
  const seenIds = new Set<string>();
  const consumedIndices = new Set<number>();

  // Scan 3-word, 2-word, then 1-word n-grams (longest match first)
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i <= tokens.length - n; i++) {
      let alreadyConsumed = false;
      for (let k = i; k < i + n; k++) {
        if (consumedIndices.has(k)) {
          alreadyConsumed = true;
          break;
        }
      }
      if (alreadyConsumed) continue;

      const phrase = tokens.slice(i, i + n).join(' ');
      const res = resolveIngredientAlias(phrase);
      if (res.status === 'matched') {
        if (!seenIds.has(res.ingredient.id)) {
          seenIds.add(res.ingredient.id);
          matchedIds.push(res.ingredient.id);
        }
        for (let k = i; k < i + n; k++) {
          consumedIndices.add(k);
        }
      }
    }
  }

  const dishKeywords: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!STOP_WORDS.has(tok) && !dishKeywords.includes(tok)) {
      dishKeywords.push(tok);
    }
  }

  const pantryIds = new Set(pantry.map((p) => p.ingredientId));
  const excludedIds = new Set(preferences.excludedIngredientIds);
  const allergySet = new Set(preferences.allergies);

  const missingFromPantry: RequestIntent['missingFromPantry'] = [];
  const conflicts: string[] = [];

  for (const id of matchedIds) {
    const canonical = INGREDIENT_BY_ID.get(id);
    if (!canonical) continue;

    // Covered if in pantry OR (assumeStaples is enabled and ingredient is a staple)
    const coveredByPantry = pantryIds.has(id);
    const coveredByStaples = preferences.assumeStaples && canonical.isStaple;
    if (!coveredByPantry && !coveredByStaples) {
      missingFromPantry.push({
        ingredientId: canonical.id,
        name: canonical.name,
        nameTa: canonical.nameTa,
        unit: canonical.defaultUnit,
      });
    }

    if (!isDietCompatible(preferences.diet, canonical.dietClassification)) {
      conflicts.push(
        `${canonical.name} conflicts with your ${preferences.diet.replace('_', '-')} diet preference`
      );
    }

    const matchingAllergens = canonical.allergens.filter((a) =>
      allergySet.has(a)
    );
    if (matchingAllergens.length > 0) {
      conflicts.push(
        `${canonical.name} contains ${matchingAllergens.join(', ')}, which is excluded by your allergy settings`
      );
    }

    if (excludedIds.has(canonical.id)) {
      conflicts.push(
        `${canonical.name} is in your excluded ingredients list`
      );
    }
  }

  const feasible = conflicts.length === 0 && missingFromPantry.length <= 2;

  let message: string | undefined;
  if (conflicts.length > 0) {
    message = `Your request conflicts with your saved preferences (${conflicts.join('; ')}). UseFirst kept your restrictions active and looked for safe alternatives.`;
  } else if (missingFromPantry.length > 2) {
    const requestedLabels = matchedIds
      .map((id) => INGREDIENT_BY_ID.get(id))
      .filter((c): c is CanonicalIngredient => Boolean(c))
      .map(formatIngredientLabel);
    const missingLabels = missingFromPantry.map(
      (m) => INGREDIENT_BY_ID.get(m.ingredientId)
    ).filter((c): c is CanonicalIngredient => Boolean(c)).map(formatIngredientLabel);

    message = `${trimmed} needs ${formatListEnglish(requestedLabels)}. You are missing ${formatListEnglish(missingLabels)}, so UseFirst cannot validate it with your current pantry (maximum 2 missing ingredients allowed).`;
  } else if (missingFromPantry.length > 0) {
    const missingLabels = missingFromPantry
      .map((m) => INGREDIENT_BY_ID.get(m.ingredientId))
      .filter((c): c is CanonicalIngredient => Boolean(c))
      .map(formatIngredientLabel);
    message = `Your request uses ${formatListEnglish(missingLabels)}, which ${missingFromPantry.length === 1 ? 'is' : 'are'} not in your pantry. You can add missing items to your shopping list below.`;
  }

  return {
    kind: 'specific',
    rawText: trimmed,
    requestedIngredientIds: matchedIds,
    dishKeywords,
    missingFromPantry,
    conflicts,
    feasible,
    message,
  };
}

export function toRequestAnalysis(intent: RequestIntent): RequestAnalysis {
  const requestedIngredientNames = intent.requestedIngredientIds
    .map((id) => INGREDIENT_BY_ID.get(id)?.name ?? id);

  return {
    kind: intent.kind,
    requestedIngredientNames,
    missing: intent.missingFromPantry.map((m) => ({
      ingredientId: m.ingredientId,
      name: m.name,
      unit: m.unit,
    })),
    conflicts: intent.conflicts,
    feasible: intent.feasible,
    message: intent.message,
  };
}
