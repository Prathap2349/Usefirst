import { normalizeUiLanguage } from '@/lib/i18n/languages';
import { UiLanguage } from '@/lib/i18n/types';
import {
  AiProviderName,
  generateAiCandidates,
  isAnyAiConfigured,
} from '@/lib/recipes/aiProvider';
import { CURATED_FALLBACK_RECIPES } from '@/lib/recipes/fallbacks';
import { GeminiGenerationResult } from '@/lib/recipes/gemini';
import {
  normalizeRecipeName,
  RatedRecipeHint,
  rankValidatedEntries,
} from '@/lib/recipes/ranking';
import { repairSafeRecipeCandidate } from '@/lib/recipes/repairCandidate';
import {
  generateRequestedDish,
  RequestedDishRawGeneratorFn,
} from '@/lib/recipes/requestedDish';
import {
  analyseRequest,
  RequestIntent,
  toRequestAnalysis,
} from '@/lib/recipes/requestIntent';
import {
  CookingPreferences,
  GenerateRecipesResponse,
  PantryItem,
  RecipeCandidate,
  RejectedRecipeEntry,
  RequestedDishResult,
  ValidatedRecipeEntry,
} from '@/lib/types';
import { validateRecipeCandidate } from '@/lib/validator/engine';
import { normalizePantry } from '@/lib/validator/pantry';

export type GeminiGeneratorFn = (params: {
  pantry: PantryItem[];
  preferences: CookingPreferences;
  freeTextRequest: string;
  count: number;
  previousFailures?: RejectedRecipeEntry[];
  acceptedNames?: string[];
  recentRecipeNames?: string[];
  intent?: RequestIntent;
  uiLanguage?: UiLanguage;
  deadlineMs?: number;
  preferredProvider?: AiProviderName;
}) => Promise<GeminiGenerationResult & { provider?: AiProviderName }>;

const TARGET_RECIPE_COUNT = 3;
const FIRST_CALL_CANDIDATE_COUNT = 4;
const MAX_GEMINI_CALLS = 2;
const TOTAL_GENERATE_BUDGET_MS = 20_000;

export async function orchestrateRecipeGeneration(params: {
  pantry: PantryItem[];
  preferences: CookingPreferences;
  freeTextRequest: string;
  uiLanguage?: UiLanguage;
  recentRecipeNames?: string[];
  ratedRecipes?: RatedRecipeHint[];
  lane?: 'all' | 'requested' | 'pantry';
  generator?: GeminiGeneratorFn;
  requestedDishGenerator?: RequestedDishRawGeneratorFn;
  aiConfigured?: boolean;
}): Promise<GenerateRecipesResponse> {
  const {
    pantry: rawPantry,
    preferences,
    freeTextRequest,
    uiLanguage,
    recentRecipeNames = [],
    ratedRecipes = [],
    lane = 'all',
    generator = generateAiCandidates,
    requestedDishGenerator,
    aiConfigured = isAnyAiConfigured(),
  } = params;
  const resolvedLanguage = normalizeUiLanguage(
    uiLanguage ?? preferences.uiLanguage
  );

  const deadlineMs = Date.now() + TOTAL_GENERATE_BUDGET_MS;
  const { items: pantry } = normalizePantry(rawPantry);
  const intent = analyseRequest({ freeTextRequest, pantry, preferences });
  const requestAnalysis = toRequestAnalysis(intent);

  // Lane A only ("requested"): does not require non-empty pantry to show the original recipe
  if (lane === 'requested') {
    if (intent.kind !== 'specific') {
      return {
        status: 'ok',
        accepted: [],
        rejected: [],
        usedFallback: false,
        aiAvailable: aiConfigured,
        callsMade: 0,
        requestAnalysis,
        lane: 'requested',
      };
    }

    const requestedDish = await generateRequestedDish({
      freeTextRequest,
      pantry,
      preferences,
      uiLanguage: resolvedLanguage,
      rawGenerator: requestedDishGenerator,
      aiConfigured,
    });

    return {
      status: 'ok',
      accepted: [],
      rejected: [],
      usedFallback: false,
      aiAvailable: aiConfigured,
      callsMade: aiConfigured || requestedDishGenerator ? 1 : 0,
      requestAnalysis,
      requestedDish,
      lane: 'requested',
      provider: requestedDish.provider,
    };
  }

  // Rule 1: Empty inventory -> do not call Gemini for Lane B, return EMPTY_INVENTORY
  if (pantry.length === 0) {
    return {
      status: 'error',
      accepted: [],
      rejected: [
        {
          candidate: { name: 'Pantry check' },
          validation: {
            passed: false,
            reasonCodes: ['EMPTY_INVENTORY'],
            missingIngredients: [],
            shortfalls: [],
            humanReadableExplanation: [
              'Your pantry is empty. Add at least one valid ingredient before generating recipes.',
            ],
          },
          source: 'ai',
          attempt: 0,
        },
      ],
      usedFallback: false,
      aiAvailable: aiConfigured,
      callsMade: 0,
      errorCode: 'EMPTY_INVENTORY',
      errorMessage:
        'Your pantry is empty. Add at least one ingredient to generate recipes.',
      requestAnalysis,
      lane,
    };
  }

  // If lane === 'all' and request is specific, launch Lane A in parallel with Lane B
  // (Skip live Lane A network call when a mocked Lane B generator is injected without a Lane A mock)
  const shouldRunLaneA =
    lane === 'all' &&
    intent.kind === 'specific' &&
    (generator === generateAiCandidates || Boolean(requestedDishGenerator));
  const laneAPromise: Promise<RequestedDishResult | undefined> = shouldRunLaneA
    ? generateRequestedDish({
        freeTextRequest,
        pantry,
        preferences,
        uiLanguage: resolvedLanguage,
        rawGenerator: requestedDishGenerator,
        aiConfigured,
      })
    : Promise.resolve(undefined);

  const accepted: ValidatedRecipeEntry[] = [];
  const rejected: RejectedRecipeEntry[] = [];
  const seenSignatures = new Set<string>();
  const seenNames = new Set<string>();

  let callsMade = 0;
  let lastErrorCode: string | undefined;
  let lastErrorMessage: string | undefined;
  let activeProvider: AiProviderName | undefined;

  if (aiConfigured) {
    for (let attempt = 1; attempt <= MAX_GEMINI_CALLS; attempt++) {
      if (accepted.length >= TARGET_RECIPE_COUNT) {
        break;
      }
      if (attempt > 1 && Date.now() + 2500 >= deadlineMs) {
        break;
      }

      const countToRequest =
        attempt === 1
          ? FIRST_CALL_CANDIDATE_COUNT
          : Math.max(TARGET_RECIPE_COUNT - accepted.length, 1);

      callsMade += 1;
      const genResult = await generator({
        pantry,
        preferences,
        freeTextRequest,
        count: countToRequest,
        previousFailures: attempt > 1 ? rejected : undefined,
        acceptedNames:
          accepted.length > 0
            ? accepted.map((a) => a.candidate.name)
            : undefined,
        recentRecipeNames,
        intent,
        uiLanguage: resolvedLanguage,
        deadlineMs,
        preferredProvider: activeProvider,
      });

      if (genResult.provider) {
        activeProvider = genResult.provider;
      }

      if (!genResult.ok) {
        lastErrorCode = genResult.errorCode;
        lastErrorMessage = genResult.errorMessage;
        if (
          genResult.errorCode === 'API_KEY_MISSING' ||
          genResult.errorCode === 'QUOTA_EXCEEDED' ||
          genResult.errorCode === 'TIMEOUT'
        ) {
          break;
        }
        continue;
      }

      for (const rawCandidate of genResult.candidates) {
        let candidateForValidation: unknown = rawCandidate;
        let validation = validateRecipeCandidate(
          candidateForValidation,
          pantry,
          preferences
        );

        if (!validation.passed) {
          const repaired = repairSafeRecipeCandidate(rawCandidate);
          const repairedValidation = validateRecipeCandidate(
            repaired,
            pantry,
            preferences
          );
          if (repairedValidation.passed) {
            candidateForValidation = repaired;
            validation = repairedValidation;
          }
        }

        if (validation.passed) {
          const candidate = candidateForValidation as RecipeCandidate;
          const normName = normalizeRecipeName(candidate.name);
          if (
            seenSignatures.has(validation.normalizedSignature) ||
            seenNames.has(normName)
          ) {
            continue;
          }
          seenSignatures.add(validation.normalizedSignature);
          seenNames.add(normName);
          accepted.push({
            candidate,
            validation,
            source: 'ai',
          });
        } else {
          const name =
            typeof rawCandidate === 'object' &&
            rawCandidate !== null &&
            'name' in rawCandidate &&
            typeof (rawCandidate as { name: unknown }).name === 'string'
              ? (rawCandidate as { name: string }).name
              : 'Unnamed AI candidate';
          rejected.push({
            candidate:
              typeof rawCandidate === 'object' && rawCandidate !== null
                ? { ...(rawCandidate as Partial<RecipeCandidate>), name }
                : { name },
            validation,
            source: 'ai',
            attempt,
          });
        }
      }
    }
  } else {
    lastErrorCode = 'API_KEY_MISSING';
    lastErrorMessage =
      'No AI API key is configured. Checking curated fallback recipes instead.';
  }

  // Fallback recipes: only if Gemini failed or retries exhausted and < 3 valid recipes.
  let usedFallback = false;
  if (accepted.length < TARGET_RECIPE_COUNT) {
    const validFallbacks: ValidatedRecipeEntry[] = [];
    for (const fallback of CURATED_FALLBACK_RECIPES) {
      const validation = validateRecipeCandidate(fallback, pantry, preferences);
      if (validation.passed) {
        const normName = normalizeRecipeName(fallback.name);
        if (
          seenSignatures.has(validation.normalizedSignature) ||
          seenNames.has(normName)
        ) {
          continue;
        }
        validFallbacks.push({
          candidate: fallback,
          validation,
          source: 'fallback',
        });
      } else {
        console.info(
          `[UseFirst Fallback Skipped] "${fallback.name}" failed validation: ${validation.reasonCodes.join(', ')}`
        );
      }
    }

    const rankedFallbacks = rankValidatedEntries(
      validFallbacks,
      intent,
      recentRecipeNames,
      ratedRecipes
    );

    for (const fb of rankedFallbacks) {
      if (accepted.length >= TARGET_RECIPE_COUNT) break;
      const normName = normalizeRecipeName(fb.candidate.name);
      seenSignatures.add(fb.validation.normalizedSignature);
      seenNames.add(normName);
      accepted.push(fb);
      usedFallback = true;
    }
  }

  const rankedTop = rankValidatedEntries(
    accepted,
    intent,
    recentRecipeNames,
    ratedRecipes
  ).slice(0, TARGET_RECIPE_COUNT);

  const blockingSummary: string[] = [];
  if (rankedTop.length === 0) {
    const reasonSet = new Set<string>();
    for (const r of rejected) {
      for (const code of r.validation.reasonCodes) {
        reasonSet.add(code);
      }
    }
    if (reasonSet.has('URGENT_INGREDIENT_NOT_USED')) {
      blockingSummary.push(
        'One or more recipes did not include all ingredients marked as Today.'
      );
    }
    if (reasonSet.has('ALLERGEN_PRESENT')) {
      blockingSummary.push(
        'Candidate recipes conflicted with your selected allergy exclusions.'
      );
    }
    if (reasonSet.has('DIET_MISMATCH')) {
      blockingSummary.push(
        'Candidate recipes conflicted with your selected diet preference.'
      );
    }
    if (reasonSet.has('TOO_MANY_MISSING')) {
      blockingSummary.push(
        'Available recipes required more than 2 ingredients missing from your pantry.'
      );
    }
    if (reasonSet.has('TIME_LIMIT_EXCEEDED')) {
      blockingSummary.push(
        `Recipes exceeded your ${preferences.maxCookingMinutes}-minute cooking time limit.`
      );
    }
    if (reasonSet.has('EQUIPMENT_UNAVAILABLE')) {
      blockingSummary.push(
        `Recipes required more than ${preferences.availableBurners} concurrent burner(s).`
      );
    }
    if (blockingSummary.length === 0) {
      blockingSummary.push(
        'Try adding 1-2 more pantry items, relaxing the cooking time limit, or adjusting Today priorities.'
      );
    }
  }

  const requestedDish = await laneAPromise;

  return {
    status: rankedTop.length > 0 ? 'ok' : 'no_valid_recipes',
    accepted: rankedTop,
    rejected,
    usedFallback,
    aiAvailable: aiConfigured,
    callsMade,
    errorCode: lastErrorCode,
    errorMessage: lastErrorMessage,
    blockingSummary: blockingSummary.length > 0 ? blockingSummary : undefined,
    requestAnalysis,
    requestedDish,
    lane,
    provider: activeProvider ?? requestedDish?.provider,
  };
}
