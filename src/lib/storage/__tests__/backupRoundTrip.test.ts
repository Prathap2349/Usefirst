import { describe, expect, it } from 'vitest';
import { buildBackupPayload, parseAndValidateBackup } from '@/lib/storage/backup';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { ActivityRecord, PantryItem, UserBackupPayload } from '@/lib/types';

const PANTRY: PantryItem[] = [
  { ingredientId: 'tomato', quantity: 4, unit: 'piece', priority: 'Today' },
];

/**
 * These are the activity types the app really appends at runtime.
 * `ingredient_added` fires on every pantry add and `data_imported` after every
 * import, so a real user's export always contains them.
 */
const REAL_ACTIVITY_LOG: ActivityRecord[] = [
  {
    id: 'a1',
    type: 'ingredient_added',
    label: 'Added Tomato (4 piece)',
    timestamp: '2026-12-13T10:00:00.000Z',
  },
  {
    id: 'a2',
    type: 'pantry_updated',
    label: 'Updated Tomato',
    timestamp: '2026-12-13T10:02:00.000Z',
  },
  {
    id: 'a3',
    type: 'data_imported',
    label: 'Imported backup data',
    timestamp: '2026-12-13T10:05:00.000Z',
  },
];

function buildPayload(activityLog: ActivityRecord[]): UserBackupPayload {
  return buildBackupPayload({
    pantry: PANTRY,
    preferences: DEFAULT_PREFERENCES,
    savedRecipes: [],
    history: [],
    activityLog,
    themeMode: 'system',
    uiLanguage: 'en',
  });
}

describe('backup export -> import round trip', () => {
  it('restores a backup whose activity log contains ingredient_added and data_imported', () => {
    const parsed = parseAndValidateBackup(JSON.stringify(buildPayload(REAL_ACTIVITY_LOG)));

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.data.pantry).toHaveLength(1);
    expect(parsed.data.pantry[0].ingredientId).toBe('tomato');
    expect(parsed.data.activityLog.map((a) => a.type)).toEqual([
      'ingredient_added',
      'pantry_updated',
      'data_imported',
    ]);
  });

  it('drops an unrecognised future activity type instead of rejecting the whole backup', () => {
    const payload = buildPayload(REAL_ACTIVITY_LOG);
    // Simulate a log written by a future build that added a new activity type.
    payload.activityLog.push({
      id: 'future-1',
      type: 'shopping_updated' as ActivityRecord['type'],
      label: 'Added Milk to shopping list',
      timestamp: '2026-12-13T10:07:00.000Z',
    });

    const parsed = parseAndValidateBackup(JSON.stringify(payload));

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // The valid rows survive; only the unknown row is discarded.
    expect(parsed.data.activityLog.map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
    expect(parsed.data.pantry).toHaveLength(1);
  });

  it('still rejects a backup whose required sections are malformed', () => {
    const payload = buildPayload(REAL_ACTIVITY_LOG) as unknown as Record<string, unknown>;
    payload.pantry = [{ ingredientId: 'tomato', quantity: -5, unit: 'piece', priority: 'Today' }];

    const parsed = parseAndValidateBackup(JSON.stringify(payload));

    expect(parsed.ok).toBe(false);
  });
});
