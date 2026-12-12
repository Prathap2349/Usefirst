import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as deleteAccountPost } from '@/app/api/account/delete/route';
import { getRecipeVisual } from '@/lib/recipes/visuals';
import { buildBackupPayload, parseAndValidateBackup } from '@/lib/storage/backup';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { idbClearAll, idbGet, idbSet } from '@/lib/storage/indexedDb';
import {
  clearAllLocalSettings,
  loadLocalPreferences,
  loadStorageMode,
  loadThemeMode,
  saveLocalPreferences,
  saveStorageMode,
  saveThemeMode,
} from '@/lib/storage/localPrefs';
import {
  mergeGuestAndCloudState,
  resolveSyncState,
} from '@/lib/supabase/sync';
import { PantryItem } from '@/lib/types';

describe('Local Storage, Backup Export/Import, Theme, and Guest-to-Account Migration', () => {
  it('persists and retrieves pantry data in IndexedDB fallback store', async () => {
    await idbClearAll();
    const sample: PantryItem[] = [
      { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Today' },
    ];
    await idbSet('pantry', sample);
    const loaded = await idbGet<PantryItem[]>('pantry', []);
    expect(loaded).toEqual(sample);
  });

  it('persists light/dark/system theme and guest storage mode', () => {
    clearAllLocalSettings();
    expect(loadThemeMode()).toBe('system');
    expect(loadStorageMode()).toBe('local');

    saveThemeMode('dark');
    expect(loadThemeMode()).toBe('dark');

    saveThemeMode('light');
    expect(loadThemeMode()).toBe('light');

    saveStorageMode('cloud');
    expect(loadStorageMode()).toBe('cloud');

    saveLocalPreferences({ ...DEFAULT_PREFERENCES, maxCookingMinutes: 25 });
    expect(loadLocalPreferences().maxCookingMinutes).toBe(25);
  });

  it('exports and validates JSON backup payloads and rejects malformed backups', () => {
    const payload = buildBackupPayload({
      pantry: [
        { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
      ],
      preferences: DEFAULT_PREFERENCES,
      savedRecipes: [],
      history: [],
      activityLog: [],
      themeMode: 'dark',
    });

    const json = JSON.stringify(payload);
    const parsed = parseAndValidateBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.pantry[0].ingredientId).toBe('rice');
      expect(parsed.data.themeMode).toBe('dark');
    }

    expect(parseAndValidateBackup('{bad json').ok).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ schemaVersion: 99 })).ok).toBe(
      false
    );
  });

  it('merges guest data into cloud state without duplicating pantry or history records', () => {
    const merged = mergeGuestAndCloudState(
      {
        pantry: [
          {
            ingredientId: 'tomato',
            quantity: 3,
            unit: 'piece',
            priority: 'Today',
            addedAt: '2026-12-11T11:00:00.000Z',
          },
          { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
        ],
        preferences: DEFAULT_PREFERENCES,
        savedRecipes: [],
        shoppingList: [
          {
            id: 's1',
            name: 'Green chilli',
            quantity: 2,
            unit: 'piece',
            category: 'vegetable',
            purchased: false,
            addedAt: '2026-12-11T10:00:00.000Z',
          },
        ],
        mealPlan: [],
        history: [
          {
            id: 'h1',
            recipeName: 'Tomato Rice',
            generatedAt: '2026-12-11T10:00:00.000Z',
            status: 'accepted',
            source: 'ai',
            score: 100,
            candidate: { name: 'Tomato Rice' },
            validation: {
              passed: false,
              reasonCodes: ['EMPTY_INVENTORY'],
              missingIngredients: [],
              shortfalls: [],
              humanReadableExplanation: [],
            },
            pantrySnapshotCount: 2,
          },
        ],
        activityLog: [],
        themeMode: 'light',
      },
      {
        user_id: 'user-123',
        pantry: [
          {
            ingredientId: 'tomato',
            quantity: 1,
            unit: 'piece',
            priority: 'Normal',
            addedAt: '2026-12-11T09:00:00.000Z',
          },
        ],
        preferences: DEFAULT_PREFERENCES,
        saved_recipes: [],
        shopping_list: [],
        meal_plan: [],
        history: [
          {
            id: 'h1',
            recipeName: 'Tomato Rice',
            generatedAt: '2026-12-11T10:00:00.000Z',
            status: 'accepted',
            source: 'ai',
            score: 100,
            candidate: { name: 'Tomato Rice' },
            validation: {
              passed: false,
              reasonCodes: ['EMPTY_INVENTORY'],
              missingIngredients: [],
              shortfalls: [],
              humanReadableExplanation: [],
            },
            pantrySnapshotCount: 2,
          },
        ],
        activity_log: [],
        theme_mode: 'system',
        version: 1,
        updated_at: '2026-12-11T09:00:00.000Z',
      }
    );

    expect(merged.pantry).toHaveLength(2);
    const tomato = merged.pantry.find((p) => p.ingredientId === 'tomato');
    expect(tomato?.quantity).toBe(3);
    expect(tomato?.priority).toBe('Today');
    expect(merged.history).toHaveLength(1);
    expect(merged.shopping_list).toHaveLength(1);
  });

  it('resolves sync conflicts using timestamps instead of overwriting newer cloud data', () => {
    const baseLocal = {
      pantry: [],
      preferences: DEFAULT_PREFERENCES,
      savedRecipes: [],
      history: [],
      shoppingList: [],
      mealPlan: [],
      activityLog: [],
      themeMode: 'system' as const,
    };

    const cloud = {
      user_id: 'u1',
      pantry: [{ ingredientId: 'rice', quantity: 500, unit: 'g' as const, priority: 'Normal' as const }],
      preferences: DEFAULT_PREFERENCES,
      saved_recipes: [],
      history: [],
      shopping_list: [],
      meal_plan: [],
      activity_log: [],
      theme_mode: 'system' as const,
      version: 2,
      updated_at: '2026-12-11T12:00:00.000Z',
    };

    // Cloud newer, local unchanged -> pull
    const pullRes = resolveSyncState({
      local: baseLocal,
      localUpdatedAt: '2026-12-11T10:00:00.000Z',
      lastSyncedAt: '2026-12-11T10:00:00.000Z',
      cloud,
    });
    expect(pullRes.action).toBe('pull');

    // Both changed since lastSyncedAt -> conflict
    const conflictRes = resolveSyncState({
      local: baseLocal,
      localUpdatedAt: '2026-12-11T13:00:00.000Z',
      lastSyncedAt: '2026-12-11T10:00:00.000Z',
      cloud,
    });
    expect(conflictRes.action).toBe('conflict');
  });

  it('maps distinct recipe visuals for Indian dishes', () => {
    expect(getRecipeVisual('Indian Masala Egg Bhurji').src).toBe(
      '/images/recipe-egg-bhurji.webp'
    );
    expect(getRecipeVisual('Tempered Curd Rice').src).toBe(
      '/images/recipe-curd-rice.webp'
    );
    expect(getRecipeVisual('Aloo Palak').src).toBe(
      '/images/recipe-aloo-palak.webp'
    );
    expect(getRecipeVisual('Homestyle Dal Tadka').src).toBe(
      '/images/recipe-dal-tadka.webp'
    );
  });

  it('rejects unauthenticated account deletion requests', async () => {
    const req = new NextRequest('http://localhost:3000/api/account/delete', {
      method: 'POST',
    });
    const res = await deleteAccountPost(req);
    expect([401, 503]).toContain(res.status);
  });
});
