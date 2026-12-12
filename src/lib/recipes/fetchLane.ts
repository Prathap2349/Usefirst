import { GenerateRecipesResponse } from '@/lib/types';

export type LaneApiParseResult =
  | { ok: true; data: GenerateRecipesResponse }
  | { ok: false; errorMessage: string; status: number };

/**
 * Safely parses a /api/generate-recipes Response, handling non-OK statuses
 * (429, 400, 500) and non-JSON response bodies without throwing.
 */
export async function parseLaneResponse(
  res: Response
): Promise<LaneApiParseResult> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  const parsedObj =
    typeof body === 'object' && body !== null
      ? (body as Partial<GenerateRecipesResponse>)
      : null;

  if (!res.ok) {
    if (parsedObj?.errorMessage) {
      return {
        ok: false,
        status: res.status,
        errorMessage: parsedObj.errorMessage,
      };
    }
    if (res.status === 429) {
      const retryAfter = res.headers.get('retry-after');
      return {
        ok: false,
        status: 429,
        errorMessage: retryAfter
          ? `Too many requests. Please wait ${retryAfter} seconds and try again.`
          : 'Too many requests. Please wait a moment and try again.',
      };
    }
    if (res.status >= 500) {
      return {
        ok: false,
        status: res.status,
        errorMessage:
          'The UseFirst server had a temporary issue. Please try again in a moment.',
      };
    }
    return {
      ok: false,
      status: res.status,
      errorMessage: 'Unable to process recipe request. Please check your entries.',
    };
  }

  if (!parsedObj || typeof parsedObj.status !== 'string') {
    return {
      ok: false,
      status: res.status,
      errorMessage: 'Received an unexpected response from the recipe server.',
    };
  }

  return {
    ok: true,
    data: parsedObj as GenerateRecipesResponse,
  };
}

export function computeNextConflictVersion(cloudVersion?: number | null): number {
  const base =
    typeof cloudVersion === 'number' && Number.isFinite(cloudVersion) && cloudVersion >= 1
      ? Math.floor(cloudVersion)
      : 1;
  return base + 1;
}
