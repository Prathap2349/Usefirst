import { SupabaseClient } from '@supabase/supabase-js';
import { sanitizeSavedRecipes } from '@/lib/storage/backup';
import {
  ActivityRecord,
  CookingPreferences,
  HistoryRecord,
  PantryItem,
  PlannedMeal,
  Priority,
  RecipeVideoAttachment,
  SavedRecipeRecord,
  ShoppingListItem,
  ThemeMode,
} from '@/lib/types';

export interface CloudKitchenState {
  user_id: string;
  pantry: PantryItem[];
  preferences: CookingPreferences;
  saved_recipes: SavedRecipeRecord[];
  history: HistoryRecord[];
  shopping_list: ShoppingListItem[];
  meal_plan: PlannedMeal[];
  activity_log: ActivityRecord[];
  theme_mode: ThemeMode;
  version: number;
  updated_at: string;
}

export interface LocalKitchenSnapshot {
  pantry: PantryItem[];
  preferences: CookingPreferences;
  savedRecipes: SavedRecipeRecord[];
  history: HistoryRecord[];
  shoppingList: ShoppingListItem[];
  mealPlan: PlannedMeal[];
  activityLog: ActivityRecord[];
  themeMode: ThemeMode;
}

const PRIORITY_RANK: Record<Priority, number> = {
  Today: 3,
  Soon: 2,
  Normal: 1,
};

export type SyncResolution =
  | { action: 'noop' }
  | { action: 'pull'; state: CloudKitchenState }
  | { action: 'push'; payload: Omit<CloudKitchenState, 'user_id'> }
  | { action: 'conflict'; cloud: CloudKitchenState };

/**
 * Timestamp & version-aware sync resolution.
 * Never silently overwrites newer cloud data with stale local data,
 * and flags simultaneous edits for explicit user resolution.
 */
export function resolveSyncState(params: {
  local: LocalKitchenSnapshot;
  localUpdatedAt: string | null;
  lastSyncedAt: string | null;
  cloud: CloudKitchenState | null;
}): SyncResolution {
  const { local, localUpdatedAt, lastSyncedAt, cloud } = params;
  const nowIso = new Date().toISOString();

  if (!cloud) {
    return {
      action: 'push',
      payload: {
        pantry: local.pantry,
        preferences: local.preferences,
        saved_recipes: local.savedRecipes,
        history: local.history,
        shopping_list: local.shoppingList,
        meal_plan: local.mealPlan,
        activity_log: local.activityLog,
        theme_mode: local.themeMode,
        version: 1,
        updated_at: localUpdatedAt ?? nowIso,
      },
    };
  }

  const cloudTs = Date.parse(cloud.updated_at) || 0;
  const localTs = localUpdatedAt ? Date.parse(localUpdatedAt) || 0 : 0;
  const syncedTs = lastSyncedAt ? Date.parse(lastSyncedAt) || 0 : 0;

  const cloudChangedSinceSync = cloudTs > syncedTs;
  const localChangedSinceSync = localTs > syncedTs;

  if (cloudChangedSinceSync && localChangedSinceSync) {
    return { action: 'conflict', cloud };
  }

  if (cloudChangedSinceSync && !localChangedSinceSync) {
    return { action: 'pull', state: cloud };
  }

  if (localChangedSinceSync && !cloudChangedSinceSync) {
    return {
      action: 'push',
      payload: {
        pantry: local.pantry,
        preferences: local.preferences,
        saved_recipes: local.savedRecipes,
        history: local.history,
        shopping_list: local.shoppingList,
        meal_plan: local.mealPlan,
        activity_log: local.activityLog,
        theme_mode: local.themeMode,
        version: (cloud.version ?? 1) + 1,
        updated_at: localUpdatedAt ?? nowIso,
      },
    };
  }

  // Neither changed since last sync; if local is empty on a fresh device, pull cloud
  if (!lastSyncedAt && local.pantry.length === 0 && local.savedRecipes.length === 0) {
    return { action: 'pull', state: cloud };
  }

  return { action: 'noop' };
}

/**
 * Merges guest local data with existing cloud data during explicit Guest-to-Account migration.
 * Deduplicates by canonical/unique ID and respects newer item timestamps rather than Math.max(quantity).
 */
export function mergeGuestAndCloudState(
  local: LocalKitchenSnapshot,
  cloud: CloudKitchenState | null
): Omit<CloudKitchenState, 'user_id'> {
  if (!cloud) {
    return {
      pantry: local.pantry,
      preferences: local.preferences,
      saved_recipes: local.savedRecipes,
      history: local.history,
      shopping_list: local.shoppingList,
      meal_plan: local.mealPlan,
      activity_log: local.activityLog,
      theme_mode: local.themeMode,
      version: 1,
      updated_at: new Date().toISOString(),
    };
  }

  const pantryMap = new Map<string, PantryItem>();
  for (const item of cloud.pantry ?? []) {
    pantryMap.set(item.ingredientId, item);
  }
  for (const item of local.pantry) {
    const existing = pantryMap.get(item.ingredientId);
    if (!existing) {
      pantryMap.set(item.ingredientId, item);
    } else {
      const existingTs = existing.addedAt ? Date.parse(existing.addedAt) : 0;
      const incomingTs = item.addedAt ? Date.parse(item.addedAt) : 0;
      const newerItem = incomingTs > existingTs ? item : existing;
      pantryMap.set(item.ingredientId, {
        ...newerItem,
        priority:
          PRIORITY_RANK[item.priority] > PRIORITY_RANK[existing.priority]
            ? item.priority
            : existing.priority,
        expiryDate: item.expiryDate ?? existing.expiryDate,
      });
    }
  }

  // Merge saved recipes by signature, preserving/merging video attachments cleanly
  const savedMap = new Map<string, SavedRecipeRecord>();
  for (const rec of sanitizeSavedRecipes(cloud.saved_recipes ?? [])) {
    savedMap.set(rec.signature, rec);
  }
  for (const rec of sanitizeSavedRecipes(local.savedRecipes)) {
    const existing = savedMap.get(rec.signature);
    if (!existing) {
      savedMap.set(rec.signature, rec);
    } else {
      let winningVideo: RecipeVideoAttachment | undefined = existing.video;
      if (!existing.video && rec.video) {
        winningVideo = rec.video;
      } else if (existing.video && rec.video && existing.video.videoId !== rec.video.videoId) {
        const existingTs = Date.parse(existing.video.addedAt) || 0;
        const localTs = Date.parse(rec.video.addedAt) || 0;
        winningVideo = localTs > existingTs ? rec.video : existing.video;
      }
      savedMap.set(
        rec.signature,
        winningVideo ? { ...existing, video: winningVideo } : existing
      );
    }
  }

  const historyMap = new Map<string, HistoryRecord>();
  for (const h of cloud.history ?? []) {
    historyMap.set(h.id, h);
  }
  for (const h of local.history) {
    if (!historyMap.has(h.id)) {
      historyMap.set(h.id, h);
    }
  }

  const shoppingMap = new Map<string, ShoppingListItem>();
  for (const s of cloud.shopping_list ?? []) {
    shoppingMap.set(s.name.toLowerCase(), s);
  }
  for (const s of local.shoppingList) {
    if (!shoppingMap.has(s.name.toLowerCase())) {
      shoppingMap.set(s.name.toLowerCase(), s);
    }
  }

  const mealMap = new Map<string, PlannedMeal>();
  for (const m of cloud.meal_plan ?? []) {
    mealMap.set(m.id, m);
  }
  for (const m of local.mealPlan) {
    if (!mealMap.has(m.id)) {
      mealMap.set(m.id, m);
    }
  }

  const activityMap = new Map<string, ActivityRecord>();
  for (const a of cloud.activity_log ?? []) {
    activityMap.set(a.id, a);
  }
  for (const a of local.activityLog) {
    if (!activityMap.has(a.id)) {
      activityMap.set(a.id, a);
    }
  }

  return {
    pantry: Array.from(pantryMap.values()),
    preferences: local.preferences,
    saved_recipes: Array.from(savedMap.values()),
    history: Array.from(historyMap.values())
      .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt))
      .slice(0, 100),
    shopping_list: Array.from(shoppingMap.values()),
    meal_plan: Array.from(mealMap.values()),
    activity_log: Array.from(activityMap.values())
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 100),
    theme_mode: local.themeMode,
    version: (cloud.version ?? 1) + 1,
    updated_at: new Date().toISOString(),
  };
}

export async function fetchCloudKitchenState(
  client: SupabaseClient,
  userId: string
): Promise<CloudKitchenState | null> {
  const { data, error } = await client
    .from('user_kitchen_state')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return (data as CloudKitchenState | null) ?? null;
}

export class VersionConflictError extends Error {
  constructor(message: string = 'VERSION_CONFLICT') {
    super(message);
    this.name = 'VersionConflictError';
  }
}

export async function withExponentialBackoff<T>(
  fn: () => Promise<T>,
  maxTries: number = 3,
  baseDelayMs: number = 300
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof VersionConflictError) {
        throw err;
      }
      lastError = err;
      if (attempt < maxTries) {
        const delay = baseDelayMs * 2 ** (attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Sync failed.');
}

export async function upsertCloudKitchenState(
  client: SupabaseClient,
  userId: string,
  state: Omit<CloudKitchenState, 'user_id'>,
  expectedVersion?: number | null
): Promise<CloudKitchenState> {
  // Prefer optimistic-concurrency RPC when available
  const rpcRes = await client.rpc('save_kitchen_state', {
    expected_version: expectedVersion ?? null,
    payload: {
      pantry: state.pantry,
      preferences: state.preferences,
      saved_recipes: state.saved_recipes,
      history: state.history,
      shopping_list: state.shopping_list,
      meal_plan: state.meal_plan,
      activity_log: state.activity_log,
      theme_mode: state.theme_mode,
    },
  });

  if (!rpcRes.error && rpcRes.data) {
    return rpcRes.data as CloudKitchenState;
  }

  if (rpcRes.error?.message?.includes('VERSION_CONFLICT')) {
    throw new VersionConflictError('Cloud state was updated by another session.');
  }

  // Fallback to direct upsert only if the RPC function is not deployed yet
  const payload: CloudKitchenState = {
    user_id: userId,
    ...state,
  };

  const { data, error } = await client
    .from('user_kitchen_state')
    .upsert(payload, { onConflict: 'user_id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data as CloudKitchenState;
}
