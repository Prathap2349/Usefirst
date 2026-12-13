import { UiLanguage } from '@/lib/i18n/types';
import {
  buildPrompt,
  callGeminiJsonWithFailover,
  GeminiGenerationResult,
  GeminiRawCallResult,
  generateGeminiCandidates,
  getConfiguredGeminiTemperature,
  isGeminiConfigured,
} from '@/lib/recipes/gemini';
import {
  callGroqJson,
  GROQ_PANTRY_RECIPES_SCHEMA,
  GroqJsonSchemaSpec,
  isGroqConfigured,
  parseGroqRecipesPayload,
} from '@/lib/recipes/groq';
import { RequestIntent } from '@/lib/recipes/requestIntent';
import {
  CookingPreferences,
  PantryItem,
  RejectedRecipeEntry,
} from '@/lib/types';

export type AiProviderName = 'gemini' | 'groq';

export interface AiProviderAvailability {
  aiAvailable: boolean;
  providers: {
    gemini: boolean;
    groq: boolean;
  };
}

export function parseAiProviderOrder(rawOrder?: string): AiProviderName[] {
  const input = (rawOrder ?? process.env.AI_PROVIDER_ORDER ?? 'gemini,groq')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is AiProviderName => s === 'gemini' || s === 'groq');

  const unique = Array.from(new Set(input));
  return unique.length > 0 ? unique : ['gemini', 'groq'];
}

export function getAiProviderAvailability(): AiProviderAvailability {
  const gemini = isGeminiConfigured();
  const groq = isGroqConfigured();
  return {
    aiAvailable: gemini || groq,
    providers: { gemini, groq },
  };
}

export function isAnyAiConfigured(): boolean {
  return isGeminiConfigured() || isGroqConfigured();
}

function isFailoverErrorCode(
  code?: GeminiRawCallResult['errorCode']
): boolean {
  return (
    code === 'API_KEY_MISSING' ||
    code === 'QUOTA_EXCEEDED' ||
    code === 'TIMEOUT' ||
    code === 'NETWORK_ERROR'
  );
}

/**
 * Lane A helper: tries providers in configured order (default: gemini -> groq).
 * Fails over to the next provider only on failover-type errors or missing key.
 */
export async function callAiJsonWithFailover(params: {
  prompt: string;
  geminiResponseSchema: unknown;
  groqJsonSchema?: GroqJsonSchemaSpec;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  deadlineMs?: number;
  preferredProvider?: AiProviderName;
  geminiCaller?: typeof callGeminiJsonWithFailover;
  groqCaller?: typeof callGroqJson;
}): Promise<GeminiRawCallResult & { provider?: AiProviderName }> {
  const order = params.preferredProvider
    ? [params.preferredProvider]
    : parseAiProviderOrder();
  const runGemini = params.geminiCaller ?? callGeminiJsonWithFailover;
  const runGroq = params.groqCaller ?? callGroqJson;
  const hasGroqBackup = order.includes('groq');

  let lastResult: GeminiRawCallResult = {
    ok: false,
    errorCode: 'API_KEY_MISSING',
    errorMessage: 'No AI provider is configured on the server.',
  };

  for (const provider of order) {
    const remainingMs =
      params.deadlineMs !== undefined
        ? params.deadlineMs - Date.now()
        : (params.timeoutMs ?? 15_000);
    if (params.deadlineMs !== undefined && remainingMs < 1500) {
      return {
        ok: false,
        errorCode: 'TIMEOUT',
        errorMessage: 'AI recipe generation timed out. Please try again.',
      };
    }

    const res =
      provider === 'gemini'
        ? await runGemini({
            prompt: params.prompt,
            responseSchema: params.geminiResponseSchema,
            maxOutputTokens: params.maxOutputTokens,
            temperature: params.temperature,
            timeoutMs:
              params.deadlineMs !== undefined && hasGroqBackup
                ? Math.max(2000, Math.min(params.timeoutMs ?? 14_000, remainingMs - 6_000))
                : Math.min(params.timeoutMs ?? 15_000, remainingMs),
            deadlineMs:
              params.deadlineMs !== undefined && hasGroqBackup
                ? params.deadlineMs - 6_000
                : params.deadlineMs,
          })
        : await runGroq({
            prompt: params.prompt,
            jsonSchema: params.groqJsonSchema,
            maxOutputTokens: params.maxOutputTokens,
            temperature: params.temperature,
            timeoutMs: Math.min(params.timeoutMs ?? 15_000, Math.max(1500, remainingMs)),
          });

    if (res.ok) {
      return { ...res, provider };
    }

    lastResult = res;
    if (!isFailoverErrorCode(res.errorCode)) {
      return { ...res, provider };
    }
  }

  return lastResult;
}

/**
 * Lane B helper: generates pantry recipe candidates using the configured provider order.
 * When `preferredProvider` is passed (e.g. for validation retry in the same run),
 * sticks to that provider unless it fails with a failover error and another provider is available.
 */
export async function generateAiCandidates(params: {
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
  geminiGenerator?: typeof generateGeminiCandidates;
  groqCaller?: typeof callGroqJson;
}): Promise<GeminiGenerationResult & { provider?: AiProviderName }> {
  const baseOrder = parseAiProviderOrder();
  const order: AiProviderName[] = params.preferredProvider
    ? [
        params.preferredProvider,
        ...baseOrder.filter((p) => p !== params.preferredProvider),
      ]
    : baseOrder;

  const runGemini = params.geminiGenerator ?? generateGeminiCandidates;
  const runGroq = params.groqCaller ?? callGroqJson;
  const hasGroqBackup = order.includes('groq');

  let lastResult: GeminiGenerationResult = {
    ok: false,
    candidates: [],
    errorCode: 'API_KEY_MISSING',
    errorMessage: 'No AI provider is configured on the server.',
  };

  for (const provider of order) {
    const remainingMs =
      params.deadlineMs !== undefined
        ? params.deadlineMs - Date.now()
        : 15_000;
    if (params.deadlineMs !== undefined && remainingMs < 1500) {
      return {
        ok: false,
        candidates: [],
        errorCode: 'TIMEOUT',
        errorMessage: 'AI recipe generation timed out. Please try again.',
      };
    }

    let res: GeminiGenerationResult;
    if (provider === 'gemini') {
      res = await runGemini({
        pantry: params.pantry,
        preferences: params.preferences,
        freeTextRequest: params.freeTextRequest,
        count: params.count,
        previousFailures: params.previousFailures,
        acceptedNames: params.acceptedNames,
        recentRecipeNames: params.recentRecipeNames,
        intent: params.intent,
        uiLanguage: params.uiLanguage,
        deadlineMs:
          params.deadlineMs !== undefined && hasGroqBackup
            ? params.deadlineMs - 6_000
            : params.deadlineMs,
      });
    } else {
      const prompt = buildPrompt({
        pantry: params.pantry,
        preferences: params.preferences,
        freeTextRequest: params.freeTextRequest,
        count: params.count,
        previousFailures: params.previousFailures,
        acceptedNames: params.acceptedNames,
        recentRecipeNames: params.recentRecipeNames,
        intent: params.intent,
        uiLanguage: params.uiLanguage,
      });
      const rawGroq = await runGroq({
        prompt,
        jsonSchema: GROQ_PANTRY_RECIPES_SCHEMA,
        maxOutputTokens: 4096,
        temperature: getConfiguredGeminiTemperature(),
        timeoutMs: Math.min(15_000, Math.max(1500, remainingMs)),
      });
      res = parseGroqRecipesPayload(rawGroq);
    }

    if (res.ok) {
      return { ...res, provider };
    }

    lastResult = res;
    if (!isFailoverErrorCode(res.errorCode)) {
      return { ...res, provider };
    }
  }

  return lastResult;
}
