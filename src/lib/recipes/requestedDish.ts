import { Type } from '@google/genai';
import { z } from 'zod';
import { getLanguageMeta, normalizeUiLanguage } from '@/lib/i18n/languages';
import { UiLanguage } from '@/lib/i18n/types';
import {
  ALLERGEN_LABELS,
  INGREDIENT_BY_ID,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import {
  AiProviderName,
  callAiJsonWithFailover,
  isAnyAiConfigured,
} from '@/lib/recipes/aiProvider';
import { GeminiRawCallResult } from '@/lib/recipes/gemini';
import { GROQ_REQUESTED_DISH_SCHEMA } from '@/lib/recipes/groq';
import {
  AllergenTag,
  CanonicalIngredient,
  CookingPreferences,
  DietPreference,
  PantryItem,
  RequestedDishIngredientStatus,
  RequestedDishResult,
} from '@/lib/types';
import { findAllergensInSteps } from '@/lib/validator/allergens';

const REQUESTED_DISH_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    nameTa: { type: Type.STRING },
    description: { type: Type.STRING },
    servings: { type: Type.INTEGER },
    cookingMinutes: { type: Type.INTEGER },
    maxConcurrentBurners: { type: Type.INTEGER },
    requiredEquipment: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    dietType: { type: Type.STRING },
    allergens: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          ingredientName: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unit: { type: Type.STRING },
        },
        required: ['ingredientName', 'quantity', 'unit'],
      },
    },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'name',
    'description',
    'servings',
    'cookingMinutes',
    'maxConcurrentBurners',
    'requiredEquipment',
    'dietType',
    'allergens',
    'ingredients',
    'steps',
  ],
};

const RequestedDishZodSchema = z.object({
  name: z.string().min(1).max(120),
  nameTa: z.string().max(120).optional(),
  description: z.string().min(1).max(400),
  servings: z.number().int().positive(),
  cookingMinutes: z.number().finite().positive().max(360),
  maxConcurrentBurners: z.number().int().min(1).max(10),
  requiredEquipment: z.array(z.string().min(1).max(40)).min(1).max(15),
  dietType: z.enum(['vegetarian', 'egg', 'non_vegetarian']),
  allergens: z.array(z.string().max(40)).max(15),
  ingredients: z
    .array(
      z.object({
        ingredientName: z.string().min(1).max(100),
        quantity: z.number().finite().positive(),
        unit: z.enum(['g', 'ml', 'piece', 'tsp', 'tbsp', 'cup']),
      })
    )
    .min(1)
    .max(35),
  steps: z.array(z.string().min(1).max(300)).min(1).max(8),
});

export type RequestedDishRawGeneratorFn = (params: {
  prompt: string;
}) => Promise<GeminiRawCallResult>;

function isDietAllowed(
  userDiet: DietPreference,
  itemDiet: DietPreference
): boolean {
  if (userDiet === 'vegetarian') return itemDiet === 'vegetarian';
  if (userDiet === 'egg') {
    return itemDiet === 'vegetarian' || itemDiet === 'egg';
  }
  return true;
}

function buildRequestedDishPrompt(
  freeTextRequest: string,
  uiLanguage: UiLanguage
): string {
  const langMeta = getLanguageMeta(uiLanguage);
  const languageRule =
    uiLanguage === 'en'
      ? ''
      : `- Write "name", "description", and "steps[]" in natural, simple, everyday ${langMeta.englishName} (${langMeta.nativeName}) so home cooks and elders can read it easily.
- Keep "ingredients[].ingredientName", "unit", "dietType", "allergens[]", and "requiredEquipment[]" in English so backend validation and dietary checks work accurately.
`;
  return `You are an authentic Indian & home-cooking recipe assistant.
Write the ORIGINAL, traditional recipe for the user's requested dish for EXACTLY 2 servings, with real quantities.

STRICT RULES:
- Do NOT substitute key ingredients to fit a pantry.
- Do NOT invent a different dish.
- Include every ingredient actually needed to cook the authentic dish.
- Allowed units: "g", "ml", "piece", "tsp", "tbsp", "cup".
- Declare dietType as one of: "vegetarian", "egg", or "non_vegetarian".
- Declare allergens[] using any applicable tags from: peanut, milk, egg, wheat, soy, tree_nut, fish, shellfish.
- Keep steps concise: maximum 8 steps, each under 25 words.
${languageRule}
USER REQUESTED DISH:
"""
${freeTextRequest.trim()}
"""`;
}

export async function generateRequestedDish(params: {
  freeTextRequest: string;
  pantry: PantryItem[];
  preferences: CookingPreferences;
  uiLanguage?: UiLanguage;
  rawGenerator?: RequestedDishRawGeneratorFn;
  aiConfigured?: boolean;
}): Promise<RequestedDishResult> {
  const {
    freeTextRequest,
    pantry,
    preferences,
    uiLanguage,
    rawGenerator,
    aiConfigured = isAnyAiConfigured(),
  } = params;

  if (!aiConfigured && !rawGenerator) {
    return {
      status: 'unavailable',
      ingredientStatus: [],
      warnings: [],
      errorMessage: 'No AI API key is configured.',
    };
  }

  const targetLang = normalizeUiLanguage(uiLanguage ?? preferences.uiLanguage);
  const prompt = buildRequestedDishPrompt(freeTextRequest, targetLang);
  const rawRes: GeminiRawCallResult & { provider?: AiProviderName } = rawGenerator
    ? await rawGenerator({ prompt })
    : await callAiJsonWithFailover({
        prompt,
        geminiResponseSchema: REQUESTED_DISH_SCHEMA,
        groqJsonSchema: GROQ_REQUESTED_DISH_SCHEMA,
        maxOutputTokens: 2048,
        temperature: 0.4,
        timeoutMs: 15_000,
      });

  const provider = rawRes.provider;

  if (!rawRes.ok || !rawRes.parsedJson) {
    return {
      status: 'error',
      ingredientStatus: [],
      warnings: [],
      errorMessage: rawRes.errorMessage ?? 'Unable to generate requested dish.',
      provider,
    };
  }

  const parsed = RequestedDishZodSchema.safeParse(rawRes.parsedJson);
  if (!parsed.success) {
    return {
      status: 'error',
      ingredientStatus: [],
      warnings: [],
      errorMessage: 'The generated recipe format was invalid.',
      provider,
    };
  }

  const recipe = parsed.data;
  const userAllergies = new Set<AllergenTag>(preferences.allergies);
  const excludedIds = new Set<string>(preferences.excludedIngredientIds);
  const pantryById = new Map(pantry.map((p) => [p.ingredientId, p]));

  const blockReasons: string[] = [];

  // 1. Check AI-declared dietType
  if (!isDietAllowed(preferences.diet, recipe.dietType)) {
    blockReasons.push(
      `This authentic recipe is ${recipe.dietType.replace('_', '-')}, which conflicts with your ${preferences.diet.replace('_', '-')} diet setting.`
    );
  }

  // 2. Check AI-declared allergens
  const normalizedAiAllergens: AllergenTag[] = [];
  for (const rawTag of recipe.allergens) {
    const tag = rawTag.trim().toLowerCase() as AllergenTag;
    if (tag in ALLERGEN_LABELS) {
      normalizedAiAllergens.push(tag);
      if (userAllergies.has(tag)) {
        blockReasons.push(
          `This recipe declares ${ALLERGEN_LABELS[tag]}, which is excluded by your allergy settings.`
        );
      }
    }
  }

  // 3. Check each ingredient via canonical dictionary + compute have/short/missing/other
  const ingredientStatus: RequestedDishIngredientStatus[] = [];

  for (const line of recipe.ingredients) {
    const resolution = resolveIngredientAlias(line.ingredientName);
    if (resolution.status !== 'matched') {
      // Unmatched ingredients are listed as 'other' (do not silently invent mappings)
      ingredientStatus.push({
        ingredientName: line.ingredientName,
        quantity: line.quantity,
        unit: line.unit,
        status: 'other',
      });
      continue;
    }

    const canonical: CanonicalIngredient = resolution.ingredient;

    if (!isDietAllowed(preferences.diet, canonical.dietClassification)) {
      blockReasons.push(
        `Contains ${canonical.name}, which conflicts with your ${preferences.diet.replace('_', '-')} diet setting.`
      );
    }

    for (const tag of canonical.allergens) {
      if (userAllergies.has(tag)) {
        blockReasons.push(
          `Contains ${canonical.name} (${ALLERGEN_LABELS[tag]}), which is excluded by your allergy settings.`
        );
      }
    }

    if (excludedIds.has(canonical.id)) {
      blockReasons.push(
        `Contains ${canonical.name}, which is in your excluded ingredients list.`
      );
    }

    const pantryItem = pantryById.get(canonical.id);
    if (pantryItem) {
      if (
        pantryItem.unit === line.unit &&
        pantryItem.quantity < line.quantity
      ) {
        ingredientStatus.push({
          ingredientName: canonical.name,
          canonicalId: canonical.id,
          quantity: line.quantity,
          unit: line.unit,
          status: 'short',
          pantryAvailable: pantryItem.quantity,
          shortfall: Number((line.quantity - pantryItem.quantity).toFixed(3)),
        });
      } else {
        ingredientStatus.push({
          ingredientName: canonical.name,
          canonicalId: canonical.id,
          quantity: line.quantity,
          unit: line.unit,
          status: 'have',
          pantryAvailable: pantryItem.quantity,
        });
      }
    } else if (preferences.assumeStaples && canonical.isStaple) {
      ingredientStatus.push({
        ingredientName: canonical.name,
        canonicalId: canonical.id,
        quantity: line.quantity,
        unit: line.unit,
        status: 'have',
      });
    } else {
      ingredientStatus.push({
        ingredientName: canonical.name,
        canonicalId: canonical.id,
        quantity: line.quantity,
        unit: line.unit,
        status: 'missing',
      });
    }
  }

  // 4. Check step text for allergens
  const stepHits = findAllergensInSteps(recipe.steps, preferences.allergies);
  for (const hit of stepHits) {
    blockReasons.push(
      `Recipe steps mention "${hit.keyword}" (${ALLERGEN_LABELS[hit.allergen]}), which is excluded by your allergy settings.`
    );
  }

  if (blockReasons.length > 0) {
    const uniqueReasons = Array.from(new Set(blockReasons));
    return {
      status: 'blocked',
      dishName: recipe.name,
      ingredientStatus: [],
      warnings: [],
      blockReason: uniqueReasons.join(' '),
      provider,
    };
  }

  // Time and burner limits only show warnings, not blocks
  const warnings: string[] = [];
  if (recipe.cookingMinutes > preferences.maxCookingMinutes) {
    warnings.push(
      `Estimated cooking time (${recipe.cookingMinutes} min) exceeds your ${preferences.maxCookingMinutes}-minute preference.`
    );
  }
  if (recipe.maxConcurrentBurners > preferences.availableBurners) {
    warnings.push(
      `Uses ${recipe.maxConcurrentBurners} concurrent burners (you selected ${preferences.availableBurners}).`
    );
  }

  // Ensure every ingredient in pantryById has canonical name in display
  void INGREDIENT_BY_ID;

  return {
    status: 'ok',
    dishName: recipe.name,
    recipe: {
      name: recipe.name,
      nameTa: recipe.nameTa,
      description: recipe.description,
      servings: 2,
      cookingMinutes: recipe.cookingMinutes,
      maxConcurrentBurners: recipe.maxConcurrentBurners,
      requiredEquipment: recipe.requiredEquipment,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      dietType: recipe.dietType,
      allergens: normalizedAiAllergens,
    },
    ingredientStatus,
    warnings,
    provider,
  };
}
