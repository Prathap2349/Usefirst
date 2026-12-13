import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import {
  resolveIngredientAlias,
  searchIngredients,
} from '@/lib/ingredients/dictionary';
import { getConfiguredGeminiKeys } from '@/lib/recipes/gemini';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export const maxDuration = 30;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_UPLOAD_BYTES = 4_200_000;

// The route declares maxDuration = 30s. Keep a hard internal budget so a slow
// or rate-limited provider can never push the function past the host limit and
// turn a precise error message into an opaque aborted request.
const SCAN_BUDGET_MS = 22_000;
const MAX_ATTEMPT_MS = 12_000;
const MIN_ATTEMPT_MS = 1_500;
const GROQ_RESERVE_MS = 6_000;

const ScanJsonRequestSchema = z.object({
  imageBase64: z.string().min(32).max(5_800_000),
  mimeType: z.enum([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
  ]),
});

const ScanOutputSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        quantity: z.number().finite().positive().max(10000).optional(),
        confidence: z.enum(['high', 'medium', 'low']).optional(),
      })
    )
    .max(20),
});

export type PantryScanErrorCode =
  | 'API_KEY_MISSING'
  | 'QUOTA_EXCEEDED'
  | 'TIMEOUT'
  | 'MODEL_NOT_FOUND'
  | 'INVALID_IMAGE'
  | 'UNPARSABLE_OUTPUT'
  | 'NETWORK_ERROR';

export interface DetectedPantryCandidate {
  ingredientId?: string;
  canonicalName?: string;
  detectedName: string;
  confidence: 'high' | 'medium' | 'low';
  suggestedQuantity: number;
  unit: 'piece' | 'g' | 'ml';
  suggestedMatches?: {
    id: string;
    name: string;
    defaultUnit: 'piece' | 'g' | 'ml';
  }[];
}

function getVisionModelChain(): string[] {
  const candidates = [
    process.env.GEMINI_VISION_MODEL,
    process.env.GEMINI_MODEL,
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
  ];
  const seen = new Set<string>();
  const chain: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    chain.push(trimmed);
  }
  return chain;
}

function normalizeMimeType(rawType: string, fileName?: string): string {
  const lower = rawType.toLowerCase().trim();
  if (lower === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_MIME_TYPES.has(lower)) return lower;
  const ext = fileName?.toLowerCase().split('.').pop();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic') return 'image/heic';
  if (ext === 'heif') return 'image/heif';
  return lower;
}

function classifyGeminiError(err: unknown): {
  code: PantryScanErrorCode;
  httpStatus: number;
  message: string;
  retryable: boolean;
} {
  const e = err as { status?: number; code?: string | number; name?: string; message?: string };
  const msg = String(e?.message ?? '').toLowerCase();
  const status = typeof e?.status === 'number' ? e.status : undefined;

  if (e?.name === 'AbortError' || msg.includes('abort') || msg.includes('timeout')) {
    return {
      code: 'TIMEOUT',
      httpStatus: 504,
      message: 'Photo scan timed out. Please retry with a smaller or clearer photo.',
      retryable: true,
    };
  }
  if (status === 429 || msg.includes('quota') || msg.includes('rate limit') || msg.includes('resource_exhausted')) {
    return {
      code: 'QUOTA_EXCEEDED',
      httpStatus: 429,
      message: 'AI vision quota reached. Please wait a minute or add ingredients manually.',
      retryable: true,
    };
  }
  if (status === 404 || msg.includes('not found') || msg.includes('is not supported for generatecontent')) {
    return {
      code: 'MODEL_NOT_FOUND',
      httpStatus: 502,
      message: 'The configured vision model is unavailable. Please retry or add manually.',
      retryable: true,
    };
  }
  if (status === 400 || msg.includes('unable to process input image') || msg.includes('invalid image')) {
    return {
      code: 'INVALID_IMAGE',
      httpStatus: 400,
      message: 'This image could not be read. Try a clear JPEG, PNG, or WebP photo.',
      retryable: false,
    };
  }
  return {
    code: 'NETWORK_ERROR',
    httpStatus: 502,
    message: 'Could not reach the vision service right now. You can retry or add ingredients manually.',
    retryable: true,
  };
}

function mapItemsToCandidates(
  items: z.infer<typeof ScanOutputSchema>['items']
): DetectedPantryCandidate[] {
  const candidates: DetectedPantryCandidate[] = [];
  const seenIds = new Set<string>();
  for (const item of items) {
    const resolved = resolveIngredientAlias(item.name);
    if (resolved.status === 'matched') {
      if (seenIds.has(resolved.ingredient.id)) continue;
      seenIds.add(resolved.ingredient.id);
      const defaultQty =
        resolved.ingredient.defaultUnit === 'g'
          ? 250
          : resolved.ingredient.defaultUnit === 'ml'
            ? 200
            : 2;
      candidates.push({
        ingredientId: resolved.ingredient.id,
        canonicalName: resolved.ingredient.name,
        detectedName: item.name,
        confidence: item.confidence ?? 'medium',
        suggestedQuantity: item.quantity ?? defaultQty,
        unit: resolved.ingredient.defaultUnit,
      });
    } else {
      const suggestions = searchIngredients(item.name).matches
        .slice(0, 4)
        .map((m) => ({
          id: m.id,
          name: m.name,
          defaultUnit: m.defaultUnit,
        }));
      candidates.push({
        detectedName: item.name,
        confidence: item.confidence ?? 'low',
        suggestedQuantity: item.quantity ?? 1,
        unit: 'piece',
        suggestedMatches: suggestions,
      });
    }
  }
  return candidates;
}

async function tryGroqVisionFallback(
  imageBase64: string,
  mimeType: string,
  timeoutMs: number = MAX_ATTEMPT_MS
): Promise<z.infer<typeof ScanOutputSchema> | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const groqVisionModel = process.env.GROQ_VISION_MODEL?.trim();
  if (!groqKey || !groqVisionModel || mimeType === 'image/heic' || mimeType === 'image/heif') {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    Math.max(MIN_ATTEMPT_MS, timeoutMs)
  );
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: groqVisionModel,
        temperature: 0.2,
        max_tokens: 800,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'List visible kitchen or grocery ingredients in this photo as JSON: {"items":[{"name":"string","quantity":1,"confidence":"high"|"medium"|"low"}]}. Only list clearly visible items.',
              },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${imageBase64}` },
              },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? '';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    const parsed = ScanOutputSchema.safeParse(JSON.parse(cleaned));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`pantry_scan:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        status: 'error',
        errorCode: 'QUOTA_EXCEEDED' as PantryScanErrorCode,
        error: 'Too many scan requests. Please wait a minute.',
        items: [],
      },
      { status: 429 }
    );
  }

  let imageBase64 = '';
  let mimeType = '';
  const contentType = req.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    try {
      const formData = await req.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          {
            status: 'error',
            errorCode: 'INVALID_IMAGE' as PantryScanErrorCode,
            error: 'No image file received. Please select a photo.',
            items: [],
          },
          { status: 400 }
        );
      }
      if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          {
            status: 'error',
            errorCode: 'INVALID_IMAGE' as PantryScanErrorCode,
            error: 'Compressed photo exceeds the 4 MB upload limit. Please try another photo.',
            items: [],
          },
          { status: 400 }
        );
      }
      mimeType = normalizeMimeType(file.type, file.name);
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json(
          {
            status: 'error',
            errorCode: 'INVALID_IMAGE' as PantryScanErrorCode,
            error: 'Unsupported image format. Use JPEG, PNG, WebP, or HEIC/HEIF.',
            items: [],
          },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      imageBase64 = buffer.toString('base64');
    } catch (err) {
      console.error('[pantry-scan] Failed to parse FormData upload:', err instanceof Error ? err.message : 'unknown');
      return NextResponse.json(
        {
          status: 'error',
          errorCode: 'INVALID_IMAGE' as PantryScanErrorCode,
          error: 'Could not read uploaded image.',
          items: [],
        },
        { status: 400 }
      );
    }
  } else {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          status: 'error',
          errorCode: 'INVALID_IMAGE' as PantryScanErrorCode,
          error: 'Invalid request body.',
          items: [],
        },
        { status: 400 }
      );
    }

    const parsed = ScanJsonRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          status: 'error',
          errorCode: 'INVALID_IMAGE' as PantryScanErrorCode,
          error: 'Invalid image payload (max ~4 MB JPEG, PNG, WebP, or HEIC).',
          items: [],
        },
        { status: 400 }
      );
    }
    imageBase64 = parsed.data.imageBase64;
    mimeType = parsed.data.mimeType;
  }

  const deadlineMs = Date.now() + SCAN_BUDGET_MS;
  const keys = getConfiguredGeminiKeys();
  if (keys.length === 0) {
    const groqResult = await tryGroqVisionFallback(
      imageBase64,
      mimeType,
      deadlineMs - Date.now()
    );
    if (groqResult) {
      return NextResponse.json({
        status: 'ok',
        provider: 'groq',
        items: mapItemsToCandidates(groqResult.items),
      });
    }
    return NextResponse.json({
      status: 'not_configured',
      errorCode: 'API_KEY_MISSING' as PantryScanErrorCode,
      error: 'Photo scanning requires a server-side Gemini API key. You can still add ingredients manually.',
      items: [],
    });
  }

  const modelChain = getVisionModelChain();
  let lastError: {
    code: PantryScanErrorCode;
    httpStatus: number;
    message: string;
  } = {
    code: 'NETWORK_ERROR',
    httpStatus: 502,
    message: 'Could not scan photo right now. You can retry or add ingredients manually.',
  };

  const hasGroqVision = Boolean(
    process.env.GROQ_API_KEY?.trim() && process.env.GROQ_VISION_MODEL?.trim()
  );

  apiKeyLoop: for (const apiKey of keys) {
    const ai = new GoogleGenAI({ apiKey });
    for (const model of modelChain) {
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs < MIN_ATTEMPT_MS) {
        console.warn(
          '[pantry-scan] Scan budget exhausted; stopping the model chain early.'
        );
        break apiKeyLoop;
      }
      const attemptTimeoutMs = Math.min(
        MAX_ATTEMPT_MS,
        Math.max(
          MIN_ATTEMPT_MS,
          remainingMs - (hasGroqVision ? GROQ_RESERVE_MS : 0)
        )
      );
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
                {
                  text: 'List the visible kitchen or grocery ingredients in this photo. Only list ingredients you can clearly see. Return JSON with items: [{ name, quantity, confidence ("high"|"medium"|"low") }]. Do not guess hidden items.',
                },
              ],
            },
          ],
          config: {
            abortSignal: controller.signal,
            temperature: 0.2,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      quantity: { type: Type.NUMBER },
                      confidence: { type: Type.STRING },
                    },
                    required: ['name'],
                  },
                },
              },
              required: ['items'],
            },
          },
        });

        const rawText = response.text?.trim() ?? '';
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        let rawJson: unknown;
        try {
          rawJson = JSON.parse(cleaned);
        } catch {
          console.warn(`[pantry-scan] Unparsable JSON from model=${model}`);
          lastError = {
            code: 'UNPARSABLE_OUTPUT',
            httpStatus: 502,
            message: 'AI returned an unreadable response for this photo. Please retry or add manually.',
          };
          continue;
        }

        const validated = ScanOutputSchema.safeParse(rawJson);
        if (!validated.success) {
          console.warn(`[pantry-scan] Schema validation failed for model=${model}`);
          lastError = {
            code: 'UNPARSABLE_OUTPUT',
            httpStatus: 502,
            message: 'Could not parse ingredient detections from this photo. Please retry.',
          };
          continue;
        }

        return NextResponse.json({
          status: 'ok',
          provider: 'gemini',
          model,
          items: mapItemsToCandidates(validated.data.items),
        });
      } catch (err) {
        const classified = classifyGeminiError(err);
        console.warn(
          `[pantry-scan] model=${model} failed (${classified.code}):`,
          err instanceof Error ? err.message : 'unknown'
        );
        lastError = classified;
        if (!classified.retryable) {
          return NextResponse.json(
            {
              status: 'error',
              errorCode: classified.code,
              error: classified.message,
              items: [],
            },
            { status: classified.httpStatus }
          );
        }
      } finally {
        clearTimeout(timer);
      }
    }
  }

  // Graceful fallback to Groq vision if configured
  const groqResult = await tryGroqVisionFallback(
    imageBase64,
    mimeType,
    Math.max(MIN_ATTEMPT_MS, deadlineMs - Date.now())
  );
  if (groqResult) {
    return NextResponse.json({
      status: 'ok',
      provider: 'groq',
      items: mapItemsToCandidates(groqResult.items),
    });
  }

  return NextResponse.json(
    {
      status: 'error',
      errorCode: lastError.code,
      error: lastError.message,
      items: [],
    },
    { status: lastError.httpStatus }
  );
}
