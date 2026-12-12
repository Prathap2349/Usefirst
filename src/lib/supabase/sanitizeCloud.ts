import { z } from 'zod';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { sanitizeSavedRecipes } from '@/lib/storage/backup';
import { CloudKitchenState } from '@/lib/supabase/sync';
import {
  CookingPreferencesSchema,
  PantryItemSchema,
} from '@/lib/validator/schema';
import {
  ActivityRecord,
  HistoryRecord,
  PlannedMeal,
  ShoppingListItem,
  ThemeMode,
} from '@/lib/types';

const ShoppingItemSchema = z.object({
  id: z.string().min(1).max(100),
  ingredientId: z.string().max(64).optional(),
  name: z.string().min(1).max(120),
  quantity: z.number().finite().positive().max(100000),
  unit: z.string().min(1).max(20),
  category: z.string().max(40),
  purchased: z.boolean(),
  addedAt: z.string().max(40),
});

const PlannedMealSchema = z.object({
  id: z.string().min(1).max(100),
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
  recipeSignature: z.string().max(200).optional(),
  candidate: z.any().optional(),
  completed: z.boolean(),
  addedAt: z.string().max(40),
});

const ActivityRecordSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum([
    'recipe_generated',
    'recipe_saved',
    'recipe_cooked',
    'pantry_updated',
    'meal_planned',
    'shopping_updated',
    'data_exported',
  ]),
  label: z.string().min(1).max(240),
  timestamp: z.string().max(40),
});

const ThemeModeSchema = z.enum(['light', 'dark', 'system']);

/**
 * Sanitizes all JSONB columns pulled from Supabase before applying them locally,
 * protecting against malformed or tampered cloud payloads while preserving valid data.
 */
export function sanitizeCloudKitchenState(
  raw: CloudKitchenState
): CloudKitchenState {
  const pantry = Array.isArray(raw.pantry)
    ? raw.pantry.filter((item) => PantryItemSchema.safeParse(item).success)
    : [];

  const prefsCheck = CookingPreferencesSchema.safeParse(raw.preferences);
  const preferences = prefsCheck.success ? prefsCheck.data : DEFAULT_PREFERENCES;

  const saved_recipes = sanitizeSavedRecipes(
    Array.isArray(raw.saved_recipes) ? raw.saved_recipes : []
  );

  const history: HistoryRecord[] = Array.isArray(raw.history)
    ? raw.history.filter(
        (h): h is HistoryRecord =>
          typeof h === 'object' &&
          h !== null &&
          typeof h.id === 'string' &&
          typeof h.recipeName === 'string' &&
          typeof h.generatedAt === 'string'
      )
    : [];

  const shopping_list: ShoppingListItem[] = Array.isArray(raw.shopping_list)
    ? raw.shopping_list.filter(
        (item): item is ShoppingListItem =>
          ShoppingItemSchema.safeParse(item).success
      )
    : [];

  const meal_plan: PlannedMeal[] = Array.isArray(raw.meal_plan)
    ? raw.meal_plan.filter(
        (meal): meal is PlannedMeal => PlannedMealSchema.safeParse(meal).success
      )
    : [];

  const activity_log: ActivityRecord[] = Array.isArray(raw.activity_log)
    ? raw.activity_log.filter(
        (act): act is ActivityRecord =>
          ActivityRecordSchema.safeParse(act).success
      )
    : [];

  const themeCheck = ThemeModeSchema.safeParse(raw.theme_mode);
  const theme_mode: ThemeMode = themeCheck.success ? themeCheck.data : 'system';

  return {
    ...raw,
    pantry,
    preferences,
    saved_recipes,
    history: history.slice(0, 100),
    shopping_list,
    meal_plan,
    activity_log: activity_log.slice(0, 100),
    theme_mode,
  };
}
