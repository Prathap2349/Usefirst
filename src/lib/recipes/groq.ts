import { CANONICAL_INGREDIENTS } from '@/lib/ingredients/dictionary';
import {
  GeminiGenerationResult,
  GeminiRawCallResult,
  getConfiguredGeminiTemperature,
} from '@/lib/recipes/gemini';
import { GeminiRecipesPayloadSchema } from '@/lib/validator/schema';

const GROQ_CHAT_COMPLETIONS_URL =
  'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const MAX_COOLDOWN_MS = 5 * 60 * 1000; // Cap 429 cooldown to 5 minutes
const DEFAULT_COOLDOWN_MS = 60 * 1000;

const GROQ_PLACEHOLDERS = new Set([
  'your_groq_api_key_here',
  'gsk_your_key_here',
]);

// Best-effort in-memory cooldown when Groq returns HTTP 429.
// Note: Resets on serverless cold starts.
let groqCooldownUntilMs = 0;

export function resetGroqCooldownForTests(): void {
  groqCooldownUntilMs = 0;
}

function getGroqApiKey(): string | null {
  const raw = process.env.GROQ_API_KEY?.trim();
  if (!raw || GROQ_PLACEHOLDERS.has(raw)) {
    return null;
  }
  return raw;
}

export function isGroqConfigured(): boolean {
  return getGroqApiKey() !== null;
}

export function getConfiguredGroqModel(): string {
  return process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
}

function parseRetryAfterMs(headerValue: string | null): number {
  if (!headerValue) return DEFAULT_COOLDOWN_MS;
  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(MAX_COOLDOWN_MS, Math.max(1000, Math.ceil(seconds * 1000)));
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = dateMs - Date.now();
    if (delta > 0) {
      return Math.min(MAX_COOLDOWN_MS, Math.max(1000, delta));
    }
  }
  return DEFAULT_COOLDOWN_MS;
}

function stripJsonCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export interface GroqJsonSchemaSpec {
  name: string;
  schema: Record<string, unknown>;
}

/**
 * Calls Groq's OpenAI-compatible chat completions endpoint and parses JSON output.
 * Never logs or returns the API key, request headers, or full prompt.
 */
export async function callGroqJson(params: {
  prompt: string;
  jsonSchema?: GroqJsonSchemaSpec;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}): Promise<GeminiRawCallResult> {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    return {
      ok: false,
      errorCode: 'API_KEY_MISSING',
      errorMessage: 'GROQ_API_KEY is not configured on the server.',
    };
  }

  if (Date.now() < groqCooldownUntilMs) {
    return {
      ok: false,
      errorCode: 'QUOTA_EXCEEDED',
      errorMessage: 'Backup AI service is temporarily rate-limited.',
    };
  }

  const model = getConfiguredGroqModel();
  const maxTokens = params.maxOutputTokens ?? 4096;
  const temperature = params.temperature ?? getConfiguredGeminiTemperature();
  const timeoutMs = params.timeoutMs ?? 15_000;

  const attemptRequest = async (
    useJsonSchema: boolean
  ): Promise<
    | { kind: 'ok'; content: string }
    | { kind: 'retry_json_object' }
    | { kind: 'err'; result: GeminiRawCallResult }
  > => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const responseFormat =
        useJsonSchema && params.jsonSchema
          ? {
              type: 'json_schema',
              json_schema: {
                name: params.jsonSchema.name,
                strict: false,
                schema: params.jsonSchema.schema,
              },
            }
          : { type: 'json_object' };

      const res = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content:
                'You are a precise culinary JSON generator. Return only valid JSON matching the requested structure.',
            },
            {
              role: 'user',
              content: params.prompt,
            },
          ],
          response_format: responseFormat,
          temperature,
          max_tokens: maxTokens,
        }),
        signal: controller.signal,
      });

      if (res.status === 429) {
        const retryMs = parseRetryAfterMs(res.headers.get('retry-after'));
        groqCooldownUntilMs = Date.now() + retryMs;
        return {
          kind: 'err',
          result: {
            ok: false,
            errorCode: 'QUOTA_EXCEEDED',
            errorMessage: 'Backup AI service quota is temporarily exhausted.',
          },
        };
      }

      if (res.status === 401 || res.status === 403) {
        console.warn(
          `[UseFirst Groq] Auth/permission error (HTTP ${res.status}) for model ${model}.`
        );
        return {
          kind: 'err',
          result: {
            ok: false,
            errorCode: 'QUOTA_EXCEEDED',
            errorMessage: 'Backup AI service is unavailable.',
          },
        };
      }

      if (res.status === 400 && useJsonSchema) {
        return { kind: 'retry_json_object' };
      }

      if (!res.ok) {
        console.warn(
          `[UseFirst Groq] Request failed with HTTP ${res.status} for model ${model}.`
        );
        return {
          kind: 'err',
          result: {
            ok: false,
            errorCode: 'NETWORK_ERROR',
            errorMessage: 'Unable to reach backup AI recipe service.',
          },
        };
      }

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        return {
          kind: 'err',
          result: {
            ok: false,
            errorCode: 'INVALID_JSON',
            errorMessage: 'Backup AI returned malformed response JSON.',
          },
        };
      }

      const content =
        typeof data === 'object' &&
        data !== null &&
        'choices' in data &&
        Array.isArray((data as { choices: unknown }).choices) &&
        typeof (data as { choices: Array<{ message?: { content?: unknown } }> })
          .choices[0]?.message?.content === 'string'
          ? (data as { choices: Array<{ message: { content: string } }> })
              .choices[0].message.content
          : '';

      return { kind: 'ok', content };
    } catch (err: unknown) {
      if (
        (err instanceof Error && err.name === 'AbortError') ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return {
          kind: 'err',
          result: {
            ok: false,
            errorCode: 'TIMEOUT',
            errorMessage: 'Backup AI recipe generation timed out.',
          },
        };
      }
      console.error('[UseFirst Groq Network Error] Request failed.');
      return {
        kind: 'err',
        result: {
          ok: false,
          errorCode: 'NETWORK_ERROR',
          errorMessage: 'Unable to reach backup AI recipe service.',
        },
      };
    } finally {
      clearTimeout(timer);
    }
  };

  let attempt = await attemptRequest(Boolean(params.jsonSchema));
  if (attempt.kind === 'retry_json_object') {
    attempt = await attemptRequest(false);
  }

  if (attempt.kind === 'err') {
    return attempt.result;
  }
  if (attempt.kind !== 'ok') {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: 'Unable to reach backup AI recipe service.',
    };
  }

  const rawText = stripJsonCodeFences(attempt.content);
  if (!rawText) {
    return {
      ok: false,
      errorCode: 'INVALID_JSON',
      errorMessage: 'Backup AI returned an empty response.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_JSON',
      errorMessage: 'Backup AI returned malformed or truncated JSON.',
    };
  }

  return { ok: true, parsedJson };
}

export const GROQ_PANTRY_RECIPES_SCHEMA: GroqJsonSchemaSpec = {
  name: 'usefirst_pantry_recipes',
  schema: {
    type: 'object',
    properties: {
      recipes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            nameTa: { type: 'string' },
            description: { type: 'string' },
            servings: { type: 'integer' },
            cookingMinutes: { type: 'integer' },
            maxConcurrentBurners: { type: 'integer' },
            requiredEquipment: {
              type: 'array',
              items: { type: 'string' },
            },
            ingredients: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  ingredientName: {
                    type: 'string',
                    enum: CANONICAL_INGREDIENTS.map((i) => i.name),
                  },
                  quantity: { type: 'number' },
                  unit: {
                    type: 'string',
                    enum: ['piece', 'g', 'ml'],
                  },
                },
                required: ['ingredientName', 'quantity', 'unit'],
              },
            },
            steps: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'name',
            'description',
            'servings',
            'cookingMinutes',
            'maxConcurrentBurners',
            'requiredEquipment',
            'ingredients',
            'steps',
          ],
        },
      },
    },
    required: ['recipes'],
  },
};

export const GROQ_REQUESTED_DISH_SCHEMA: GroqJsonSchemaSpec = {
  name: 'usefirst_requested_dish',
  schema: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      nameTa: { type: 'string' },
      description: { type: 'string' },
      servings: { type: 'integer' },
      cookingMinutes: { type: 'integer' },
      maxConcurrentBurners: { type: 'integer' },
      requiredEquipment: {
        type: 'array',
        items: { type: 'string' },
      },
      dietType: { type: 'string' },
      allergens: {
        type: 'array',
        items: { type: 'string' },
      },
      ingredients: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            ingredientName: { type: 'string' },
            quantity: { type: 'number' },
            unit: { type: 'string' },
          },
          required: ['ingredientName', 'quantity', 'unit'],
        },
      },
      steps: {
        type: 'array',
        items: { type: 'string' },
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
  },
};

export function parseGroqRecipesPayload(
  rawRes: GeminiRawCallResult
): GeminiGenerationResult {
  if (!rawRes.ok) {
    return {
      ok: false,
      candidates: [],
      errorCode: rawRes.errorCode,
      errorMessage: rawRes.errorMessage,
    };
  }

  const parsedJson = rawRes.parsedJson;
  const schemaCheck = GeminiRecipesPayloadSchema.safeParse(parsedJson);
  if (!schemaCheck.success) {
    const rawRecipes =
      typeof parsedJson === 'object' &&
      parsedJson !== null &&
      'recipes' in parsedJson &&
      Array.isArray((parsedJson as { recipes: unknown }).recipes)
        ? (parsedJson as { recipes: unknown[] }).recipes
        : [];

    if (rawRecipes.length > 0) {
      return { ok: true, candidates: rawRecipes };
    }

    return {
      ok: false,
      candidates: [],
      errorCode: 'INVALID_SCHEMA',
      errorMessage: 'Backup AI response did not contain a valid recipes array.',
    };
  }

  return {
    ok: true,
    candidates: schemaCheck.data.recipes,
  };
}
