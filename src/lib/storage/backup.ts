import { z } from 'zod';
import { normalizeUiLanguage } from '@/lib/i18n';
import {
  ACTIVITY_TYPES,
  ActivityRecord,
  CookingPreferences,
  HistoryRecord,
  PantryItem,
  PlannedMeal,
  RecipeVideoAttachment,
  SavedRecipeRecord,
  ShoppingListItem,
  ThemeMode,
  UiLanguage,
  UserBackupPayload,
} from '@/lib/types';
import {
  CookingPreferencesSchema,
  PantryItemSchema,
  RecipeCandidateSchema,
} from '@/lib/validator/schema';
import { YOUTUBE_VIDEO_ID_REGEX } from '@/lib/youtube/parseVideoUrl';

export function sanitizeVideoAttachment(
  raw: unknown
): RecipeVideoAttachment | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.videoId !== 'string' ||
    !YOUTUBE_VIDEO_ID_REGEX.test(obj.videoId)
  ) {
    return undefined;
  }
  const addedAt =
    typeof obj.addedAt === 'string' && obj.addedAt.length > 0
      ? obj.addedAt
      : new Date().toISOString();
  const source: RecipeVideoAttachment['source'] =
    obj.source === 'search_link'
      ? 'search_link'
      : obj.source === 'search_result'
        ? 'search_result'
        : 'pasted';

  return {
    videoId: obj.videoId,
    addedAt,
    source,
  };
}

/**
 * Sanitizes saved recipes on load, import, and cloud pull:
 * drops invalid/malicious video fields while preserving valid saved recipes.
 */
export function sanitizeSavedRecipes(rawList: unknown): SavedRecipeRecord[] {
  if (!Array.isArray(rawList)) return [];
  const clean: SavedRecipeRecord[] = [];
  for (const item of rawList) {
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as SavedRecipeRecord;
    if (
      typeof rec.signature !== 'string' ||
      !rec.candidate ||
      typeof rec.candidate.name !== 'string'
    ) {
      continue;
    }
    const cleanVideo = sanitizeVideoAttachment(rec.video);
    const copy: SavedRecipeRecord = { ...rec };
    if (cleanVideo) {
      copy.video = cleanVideo;
    } else {
      delete copy.video;
    }
    clean.push(copy);
  }
  return clean;
}

const VideoAttachmentSchema = z
  .object({
    videoId: z.string().max(32),
    addedAt: z.string().max(40),
    source: z.enum(['pasted', 'search_link', 'search_result']),
  })
  .optional();

const SavedRecipeRecordSchema = z.object({
  id: z.string().min(1).max(120),
  signature: z.string().min(1).max(240),
  candidate: RecipeCandidateSchema,
  isFavourite: z.boolean(),
  savedAt: z.string().max(40),
  updatedAt: z.string().max(40).optional().default(''),
  source: z.enum(['ai', 'fallback', 'original']).optional(),
  score: z.number().finite().min(0).max(100).optional(),
  video: z.any().optional(), // sanitized immediately by sanitizeSavedRecipes
  rating: z.number().int().min(1).max(5).optional(),
  notes: z.string().max(1000).optional(),
  cookedCount: z.number().int().min(0).max(10000).optional(),
  lastCookedAt: z.string().max(40).optional(),
});

const HistoryRecordSchema = z.object({
  id: z.string().min(1).max(120),
  recipeName: z.string().min(1).max(140),
  nameTa: z.string().max(140).optional(),
  generatedAt: z.string().max(40),
  status: z.enum(['accepted', 'rejected']),
  source: z.enum(['ai', 'fallback']),
  score: z.number().finite().min(0).max(100).optional(),
  candidate: z.object({ name: z.string().max(140).optional() }).passthrough(),
  validation: z
    .object({
      passed: z.boolean(),
      reasonCodes: z.array(z.string().max(60)).max(20),
    })
    .passthrough(),
  pantrySnapshotCount: z.number().int().min(0).max(500).optional().default(0),
});

const ShoppingListItemSchema = z.object({
  id: z.string().min(1).max(120),
  ingredientId: z.string().max(64).optional(),
  name: z.string().min(1).max(120),
  quantity: z.number().finite().positive().max(100000),
  unit: z.string().min(1).max(20),
  category: z.string().max(40),
  purchased: z.boolean(),
  addedAt: z.string().max(40),
});

const PlannedMealSchema = z.object({
  id: z.string().min(1).max(120),
  day: z.enum([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ]),
  slot: z.enum(['breakfast', 'lunch', 'dinner', 'snacks']),
  recipeName: z.string().min(1).max(140),
  recipeSignature: z.string().max(240).optional(),
  candidate: RecipeCandidateSchema.optional(),
  completed: z.boolean(),
  addedAt: z.string().max(40),
});

const ActivityRecordSchema = z.object({
  id: z.string().min(1).max(120),
  // `type` is checked separately below so an activity type written by a newer
  // build can be dropped instead of failing the whole restore. Every other
  // field is still strictly validated, so hostile or oversized rows are
  // rejected exactly as before.
  type: z.string().min(1).max(60),
  label: z.string().min(1).max(240),
  timestamp: z.string().max(40),
});
void VideoAttachmentSchema;

const BackupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string().max(40),
  pantry: z.array(PantryItemSchema).max(100),
  preferences: CookingPreferencesSchema,
  savedRecipes: z.array(SavedRecipeRecordSchema).max(200),
  history: z.array(HistoryRecordSchema).max(300),
  shoppingList: z.array(ShoppingListItemSchema).max(200).optional().default([]),
  mealPlan: z.array(PlannedMealSchema).max(200).optional().default([]),
  activityLog: z
    .array(ActivityRecordSchema)
    .max(300)
    .optional()
    .default([])
    .transform((rows) =>
      rows.filter((row): row is ActivityRecord =>
        (ACTIVITY_TYPES as readonly string[]).includes(row.type)
      )
    ),
  themeMode: z.enum(['light', 'dark', 'system']).optional().default('system'),
  uiLanguage: z.string().max(16).optional(),
});


export function buildBackupPayload(params: {
  pantry: PantryItem[];
  preferences: CookingPreferences;
  savedRecipes: SavedRecipeRecord[];
  history: HistoryRecord[];
  shoppingList?: ShoppingListItem[];
  mealPlan?: PlannedMeal[];
  activityLog: ActivityRecord[];
  themeMode: ThemeMode;
  uiLanguage?: UiLanguage;
}): UserBackupPayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    pantry: params.pantry,
    preferences: params.preferences,
    savedRecipes: sanitizeSavedRecipes(params.savedRecipes),
    history: params.history,
    shoppingList: params.shoppingList ?? [],
    mealPlan: params.mealPlan ?? [],
    activityLog: params.activityLog,
    themeMode: params.themeMode,
    uiLanguage: normalizeUiLanguage(params.uiLanguage),
  };
}

export function parseAndValidateBackup(rawJson: string):
  | { ok: true; data: UserBackupPayload }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'The selected file is not valid JSON.' };
  }

  const checked = BackupSchema.safeParse(parsed);
  if (!checked.success) {
    return {
      ok: false,
      error: 'Backup file format is invalid or unsupported.',
    };
  }

  const data = checked.data as unknown as UserBackupPayload;
  data.savedRecipes = sanitizeSavedRecipes(data.savedRecipes);
  data.uiLanguage = normalizeUiLanguage(data.uiLanguage);

  return {
    ok: true,
    data,
  };
}
