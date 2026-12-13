import {
  INGREDIENT_BY_ID,
  resolveIngredientAlias,
  SUPPORTED_UNITS,
} from '@/lib/ingredients/dictionary';
import { MASALA_BOX_ALLOWANCE_BY_ID } from '@/lib/storage/defaults';
import {
  AllergenTag,
  CanonicalIngredient,
  CookingPreferences,
  IngredientShortfall,
  MissingIngredientDetail,
  PantryItem,
  RecipeCandidate,
  UsedIngredientDetail,
  ValidationReasonCode,
  ValidationResult,
} from '@/lib/types';
import { findAllergensInSteps } from '@/lib/validator/allergens';
import { normalizePantry } from '@/lib/validator/pantry';
import { RecipeCandidateSchema } from '@/lib/validator/schema';
import { calculateRescueScore } from '@/lib/validator/score';

function computeRecipeSignature(
  name: string,
  canonicalIds: string[]
): string {
  const normName = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const sortedIds = [...new Set(canonicalIds)].sort().join(',');
  return `${normName}::${sortedIds}`;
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

export function validateRecipeCandidate(
  rawCandidate: unknown,
  rawPantry: PantryItem[],
  preferences: CookingPreferences
): ValidationResult {
  const { items: pantry } = normalizePantry(rawPantry);

  // Rule 1: Empty inventory
  if (pantry.length === 0) {
    return {
      passed: false,
      reasonCodes: ['EMPTY_INVENTORY'],
      missingIngredients: [],
      shortfalls: [],
      humanReadableExplanation: [
        'Your pantry is empty. Add at least one valid ingredient before validating recipes.',
      ],
    };
  }

  // Schema check before any semantic checks
  const parsed = RecipeCandidateSchema.safeParse(rawCandidate);
  if (!parsed.success) {
    return {
      passed: false,
      reasonCodes: ['INVALID_SCHEMA'],
      missingIngredients: [],
      shortfalls: [],
      humanReadableExplanation: [
        'The recipe response was malformed or missing required fields.',
      ],
    };
  }

  const candidate: RecipeCandidate = parsed.data;
  const reasons: ValidationReasonCode[] = [];
  const explanations: string[] = [];

  const addReason = (code: ValidationReasonCode, explanation: string) => {
    if (!reasons.includes(code)) {
      reasons.push(code);
    }
    if (!explanations.includes(explanation)) {
      explanations.push(explanation);
    }
  };

  // Fixed servings = 2
  if (candidate.servings !== 2) {
    addReason(
      'INVALID_SERVINGS',
      `Recipe declares ${candidate.servings} servings, but UseFirst requires exactly 2 servings.`
    );
  }

  // Rule 9: Time limit
  if (candidate.cookingMinutes > preferences.maxCookingMinutes) {
    addReason(
      'TIME_LIMIT_EXCEEDED',
      `AI-estimated cooking time (${candidate.cookingMinutes} min) exceeds your ${preferences.maxCookingMinutes}-minute limit.`
    );
  }

  // Rule 10: Burners
  if (candidate.maxConcurrentBurners > preferences.availableBurners) {
    addReason(
      'EQUIPMENT_UNAVAILABLE',
      `Recipe declares ${candidate.maxConcurrentBurners} concurrent burners, but you selected ${preferences.availableBurners} available.`
    );
  }

  // Normalize & merge recipe ingredients
  const mergedIngredients = new Map<
    string,
    { canonical: CanonicalIngredient; quantity: number }
  >();

  for (const line of candidate.ingredients) {
    const unitNorm = line.unit.trim().toLowerCase();
    const isSupportedUnit = (SUPPORTED_UNITS as readonly string[]).includes(
      unitNorm
    );

    if (!isSupportedUnit) {
      addReason(
        'UNIT_UNSUPPORTED',
        `Unsupported unit "${line.unit}" for "${line.ingredientName}".`
      );
    }

    if (
      typeof line.quantity !== 'number' ||
      !Number.isFinite(line.quantity) ||
      line.quantity <= 0
    ) {
      addReason(
        'INVALID_QUANTITY',
        `Invalid quantity (${line.quantity}) for "${line.ingredientName}". Quantities must be positive numbers.`
      );
    }

    const resolution = resolveIngredientAlias(line.ingredientName);
    if (resolution.status !== 'matched') {
      const detail =
        resolution.status === 'ambiguous'
          ? `"${line.ingredientName}" is ambiguous (${resolution.reason}).`
          : `Unknown ingredient "${line.ingredientName}" is not in the UseFirst dictionary.`;
      addReason('UNKNOWN_INGREDIENT', detail);
      continue;
    }

    const canonical = resolution.ingredient;

    if (isSupportedUnit && unitNorm !== canonical.defaultUnit) {
      addReason(
        'UNIT_MISMATCH',
        `${canonical.name} must use "${canonical.defaultUnit}", but "${line.unit}" was provided.`
      );
    }

    const validQty =
      typeof line.quantity === 'number' &&
      Number.isFinite(line.quantity) &&
      line.quantity > 0
        ? line.quantity
        : 0;

    const existing = mergedIngredients.get(canonical.id);
    if (existing) {
      existing.quantity = Number((existing.quantity + validQty).toFixed(3));
    } else {
      mergedIngredients.set(canonical.id, { canonical, quantity: validQty });
    }
  }

  // Rule 6, 7, 8: Diet, Allergens, Excluded ingredients
  const selectedAllergens = new Set<AllergenTag>(preferences.allergies);
  const excludedIds = new Set<string>(preferences.excludedIngredientIds);

  for (const { canonical } of mergedIngredients.values()) {
    if (!isDietCompatible(preferences.diet, canonical.dietClassification)) {
      addReason(
        'DIET_MISMATCH',
        `${canonical.name} does not match your ${preferences.diet.replace('_', '-')} diet preference.`
      );
    }

    for (const tag of canonical.allergens) {
      if (selectedAllergens.has(tag)) {
        addReason(
          'ALLERGEN_PRESENT',
          `${canonical.name} contains ${tag}, which is excluded by your allergy settings.`
        );
      }
    }

    if (excludedIds.has(canonical.id)) {
      addReason(
        'EXCLUDED_INGREDIENT',
        `${canonical.name} is in your excluded ingredients list.`
      );
    }
  }

  // Rule 7 (continued): Allergens mentioned in step text
  const stepAllergenHits = findAllergensInSteps(
    candidate.steps,
    preferences.allergies
  );
  for (const hit of stepAllergenHits) {
    addReason(
      'ALLERGEN_PRESENT',
      `Recipe instructions mention "${hit.keyword}" (${hit.allergen}), which is excluded by your allergy settings.`
    );
  }

  // Rule 4 & 12: Pantry coverage, missing ingredients, shortfalls, staples & masala box
  const pantryById = new Map<string, PantryItem>(
    pantry.map((item) => [item.ingredientId, item])
  );
  const masalaBoxSet = new Set<string>(preferences.masalaBox ?? []);
  const usedPantryIds = new Set<string>();
  const missingOrShortIds = new Set<string>();
  const missingIngredients: MissingIngredientDetail[] = [];
  const shortfalls: IngredientShortfall[] = [];
  const usedIngredients: UsedIngredientDetail[] = [];

  let hasMissingIngredient = false;
  let hasInsufficientQuantity = false;

  for (const { canonical, quantity } of mergedIngredients.values()) {
    const pantryItem = pantryById.get(canonical.id);

    if (pantryItem) {
      if (quantity > 0) {
        usedPantryIds.add(canonical.id);
      }

      if (quantity > pantryItem.quantity) {
        const shortfallAmt = Number(
          (quantity - pantryItem.quantity).toFixed(3)
        );
        missingOrShortIds.add(canonical.id);
        hasInsufficientQuantity = true;
        shortfalls.push({
          ingredientId: canonical.id,
          name: canonical.name,
          required: quantity,
          available: pantryItem.quantity,
          shortfall: shortfallAmt,
          unit: canonical.defaultUnit,
        });
      }

      usedIngredients.push({
        ingredientId: canonical.id,
        name: canonical.name,
        required: quantity,
        available: pantryItem.quantity,
        unit: canonical.defaultUnit,
        priority: pantryItem.priority,
      });
    } else if (preferences.assumeStaples && canonical.isStaple) {
      const allowance = canonical.stapleAllowance ?? 0;
      if (quantity > allowance) {
        addReason(
          'STAPLE_LIMIT_EXCEEDED',
          `Assumed staple ${canonical.name} requires ${quantity} ${canonical.defaultUnit}, exceeding the ${allowance} ${canonical.defaultUnit} allowance.`
        );
      } else {
        usedIngredients.push({
          ingredientId: canonical.id,
          name: canonical.name,
          required: quantity,
          available: allowance,
          unit: canonical.defaultUnit,
          isStapleAssumed: true,
        });
      }
    } else if (
      masalaBoxSet.has(canonical.id) &&
      MASALA_BOX_ALLOWANCE_BY_ID[canonical.id] !== undefined
    ) {
      const allowance = MASALA_BOX_ALLOWANCE_BY_ID[canonical.id];
      if (quantity > allowance) {
        addReason(
          'STAPLE_LIMIT_EXCEEDED',
          `Masala box item ${canonical.name} requires ${quantity} ${canonical.defaultUnit}, exceeding the ${allowance} ${canonical.defaultUnit} per-recipe limit.`
        );
      } else {
        usedIngredients.push({
          ingredientId: canonical.id,
          name: canonical.name,
          required: quantity,
          available: allowance,
          unit: canonical.defaultUnit,
          isStapleAssumed: true,
        });
      }
    } else {
      missingOrShortIds.add(canonical.id);
      hasMissingIngredient = true;
      missingIngredients.push({
        ingredientId: canonical.id,
        name: canonical.name,
        required: quantity,
        unit: canonical.defaultUnit,
      });
    }
  }

  if (missingOrShortIds.size > 2) {
    if (hasMissingIngredient) {
      addReason(
        'MISSING_INGREDIENT',
        `Missing ingredients: ${missingIngredients.map((m) => m.name).join(', ')}.`
      );
    }
    if (hasInsufficientQuantity) {
      addReason(
        'INSUFFICIENT_QUANTITY',
        `Insufficient pantry quantity for: ${shortfalls.map((s) => s.name).join(', ')}.`
      );
    }
    addReason(
      'TOO_MANY_MISSING',
      `Recipe has ${missingOrShortIds.size} missing or insufficient ingredients (maximum allowed is 2).`
    );
  }

  // Rule 5: Today priority enforcement
  for (const item of pantry) {
    if (item.priority === 'Today' && !usedPantryIds.has(item.ingredientId)) {
      const canonical = INGREDIENT_BY_ID.get(item.ingredientId);
      const label = canonical ? canonical.name : item.ingredientId;
      addReason(
        'URGENT_INGREDIENT_NOT_USED',
        `This recipe did not use ${label}, which you marked as Today.`
      );
    }
  }

  if (reasons.length > 0) {
    return {
      passed: false,
      reasonCodes: reasons,
      missingIngredients,
      shortfalls,
      humanReadableExplanation: explanations,
    };
  }

  // All hard gates passed — compute Rescue Score
  const score = calculateRescueScore({
    pantry,
    usedPantryIds,
    missingDistinctCount: missingOrShortIds.size,
  });

  const normalizedSignature = computeRecipeSignature(
    candidate.name,
    Array.from(mergedIngredients.keys())
  );

  return {
    passed: true,
    reasonCodes: ['VALIDATION_PASSED'],
    score,
    missingIngredients,
    usedIngredients,
    shortfalls,
    normalizedSignature,
  };
}
