import { z } from 'zod';
import {
  ActivityRecord,
  CookingPreferences,
  HistoryRecord,
  PantryItem,
  PlannedMeal,
  RecipeVideoAttachment,
  SavedRecipeRecord,
  ShoppingListItem,
  ThemeMode,
  UserBackupPayload,
} from '@/lib/types';
import {
  CookingPreferencesSchema,
  PantryItemSchema,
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

const BackupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  pantry: z.array(PantryItemSchema).max(100),
  preferences: CookingPreferencesSchema,
  savedRecipes: z.array(z.any()).max(200),
  history: z.array(z.any()).max(300),
  shoppingList: z.array(z.any()).max(200).optional().default([]),
  mealPlan: z.array(z.any()).max(200).optional().default([]),
  activityLog: z.array(z.any()).max(300).optional().default([]),
  themeMode: z.enum(['light', 'dark', 'system']).optional().default('system'),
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

  const data = checked.data as UserBackupPayload;
  data.savedRecipes = sanitizeSavedRecipes(data.savedRecipes);

  return {
    ok: true,
    data,
  };
}
