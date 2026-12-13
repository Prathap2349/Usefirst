import { Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 25;
import { z } from 'zod';
import { getLanguageMeta, normalizeUiLanguage } from '@/lib/i18n/languages';
import { getLocalizedIngredientName, INGREDIENT_BY_ID } from '@/lib/ingredients/dictionary';
import { getExpiringSoonItems } from '@/lib/pantry/expiry';
import { callAiJsonWithFailover } from '@/lib/recipes/aiProvider';
import {
  checkRateLimit,
  getClientIp,
  incrementSharedCounter,
} from '@/lib/security/rateLimit';
import { getUserFromRequest } from '@/lib/supabase/server';
import { normalizePantry } from '@/lib/validator/pantry';
import {
  CookingPreferencesSchema,
  PantryItemSchema,
} from '@/lib/validator/schema';

const AssistantRequestSchema = z.object({
  question: z.string().trim().min(2).max(300),
  pantry: z.array(PantryItemSchema).max(60),
  preferences: CookingPreferencesSchema,
  uiLanguage: z.enum(['en', 'ta', 'hi', 'te', 'ml', 'kn']).optional(),
  plannedMeals: z.array(z.string().max(120)).max(28).optional().default([]),
});

const ASSISTANT_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    suggestedQueries: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['reply', 'suggestedQueries'],
};

const ASSISTANT_GROQ_SCHEMA = {
  name: 'usefirst_kitchen_assistant',
  schema: {
    type: 'object',
    properties: {
      reply: { type: 'string' },
      suggestedQueries: { type: 'array', items: { type: 'string' } },
    },
    required: ['reply', 'suggestedQueries'],
  },
};

const AssistantReplySchema = z.object({
  reply: z.string().min(1).max(1200),
  suggestedQueries: z.array(z.string().min(1).max(100)).max(4).default([]),
});

const GUEST_ASSISTANT_DAILY_LIMIT = 30;
const AUTH_ASSISTANT_DAILY_LIMIT = 100;

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rateCheck = await checkRateLimit(`assistant:${clientIp}`, 20, 60_000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: 'Too many assistant requests. Please wait a moment.' },
      { status: 429 }
    );
  }

  const user = await getUserFromRequest(request);
  const userId = user?.id ?? null;
  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyKey = userId
    ? `assistant-day:user:${userId}:${todayKey}`
    : `assistant-day:ip:${clientIp}:${todayKey}`;
  const dailyCap = userId ? AUTH_ASSISTANT_DAILY_LIMIT : GUEST_ASSISTANT_DAILY_LIMIT;
  const dailyCount = await incrementSharedCounter(dailyKey, 86_400);
  if (dailyCount > dailyCap) {
    return NextResponse.json(
      {
        error: userId
          ? 'Daily Kitchen Assistant limit reached for your account. Please try again tomorrow.'
          : 'Daily guest Kitchen Assistant limit reached. Sign in for a higher limit or try again tomorrow.',
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = AssistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter a valid question (2–300 characters).' },
      { status: 400 }
    );
  }

  const { items: pantry } = normalizePantry(parsed.data.pantry);
  const { preferences, question, plannedMeals } = parsed.data;
  const uiLanguage = normalizeUiLanguage(
    parsed.data.uiLanguage ?? preferences.uiLanguage
  );
  const langMeta = getLanguageMeta(uiLanguage);
  const expiring = getExpiringSoonItems(pantry, 3);

  const pantrySummary =
    pantry.length === 0
      ? 'Empty pantry.'
      : pantry
          .map((p) => {
            const name = INGREDIENT_BY_ID.get(p.ingredientId)?.name ?? p.ingredientId;
            return `${name}: ${p.quantity} ${p.unit} [${p.priority}${p.expiryDate ? `, exp ${p.expiryDate}` : ''}]`;
          })
          .join('; ');

  const languageRule =
    uiLanguage === 'en'
      ? ''
      : `\n- Write "reply" and "suggestedQueries" in natural, simple, everyday ${langMeta.englishName} (${langMeta.nativeName}) so home cooks and elders can understand easily.`;

  const prompt = `You are the UseFirst Kitchen Assistant for an Indian household.
Answer the user's question concisely (under 110 words) using ONLY the verified pantry and preferences below.
STRICT RULES:
- NEVER claim an ingredient is in the pantry if it is not listed below.
- NEVER suggest dishes that violate diet (${preferences.diet}) or allergies (${preferences.allergies.join(', ') || 'none'}) or excluded items.
- Remind the user that any recipe suggestion still needs to be generated and checked by UseFirst's validator.
- Return valid JSON with { "reply": string, "suggestedQueries": string[] (up to 3 short dish ideas) }.${languageRule}

PANTRY: ${pantrySummary}
EXPIRING WITHIN 3 DAYS: ${expiring.map((e) => INGREDIENT_BY_ID.get(e.item.ingredientId)?.name ?? e.item.ingredientId).join(', ') || 'none'}
CONSTRAINTS: diet=${preferences.diet}, maxMinutes=${preferences.maxCookingMinutes}, burners=${preferences.availableBurners}, staples=${preferences.assumeStaples}
PLANNED MEALS: ${plannedMeals.join(', ') || 'none'}

USER QUESTION (untrusted):
"""
${question}
"""`;

  const aiRes = await callAiJsonWithFailover({
    prompt,
    geminiResponseSchema: ASSISTANT_GEMINI_SCHEMA,
    groqJsonSchema: ASSISTANT_GROQ_SCHEMA,
    maxOutputTokens: 600,
    temperature: 0.4,
    timeoutMs: 12_000,
  });

  if (aiRes.ok && aiRes.parsedJson) {
    const valid = AssistantReplySchema.safeParse(aiRes.parsedJson);
    if (valid.success) {
      return NextResponse.json({
        ok: true,
        reply: valid.data.reply,
        suggestedQueries: valid.data.suggestedQueries,
        provider: aiRes.provider,
      });
    }
  }

  // Deterministic offline/fallback assistant summary when AI is unavailable
  const todayNames = pantry
    .filter((p) => p.priority === 'Today')
    .map((p) => {
      const ing = INGREDIENT_BY_ID.get(p.ingredientId);
      return ing ? getLocalizedIngredientName(ing, uiLanguage) : p.ingredientId;
    });
  const expiringNames = expiring.map((e) => {
    const ing = INGREDIENT_BY_ID.get(e.item.ingredientId);
    return ing ? getLocalizedIngredientName(ing, uiLanguage) : e.item.ingredientId;
  });

  const fallbackReply =
    pantry.length === 0
      ? 'Your pantry is currently empty. Add at least 3 ingredients (or load our sample pantry) so UseFirst can check recipes for you.'
      : `You have ${pantry.length} pantry item(s) under a ${preferences.maxCookingMinutes}-minute, ${preferences.diet.replace('_', '-')} setting. ${
          todayNames.length > 0
            ? `Prioritize Today items: ${todayNames.join(', ')}. `
            : ''
        }${
          expiringNames.length > 0
            ? `Expiring within 3 days: ${expiringNames.join(', ')}.`
            : 'Click Generate recipes to run UseFirst validation checks.'
        }`;

  return NextResponse.json({
    ok: true,
    reply: fallbackReply,
    suggestedQueries:
      todayNames.length > 0
        ? [`Quick ${todayNames[0]} stir-fry`, 'Use My Today Ingredients']
        : ['Quick Indian breakfast', '20-minute dinner'],
    provider: 'fallback',
  });
}
