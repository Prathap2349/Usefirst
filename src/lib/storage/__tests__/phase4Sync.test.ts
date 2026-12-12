import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import {
  upsertCloudKitchenState,
  VersionConflictError,
  withExponentialBackoff,
} from '@/lib/supabase/sync';

describe('Phase 4 Supabase sync & security', () => {
  it('throws VersionConflictError when save_kitchen_state RPC reports VERSION_CONFLICT', async () => {
    const mockClient = {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'VERSION_CONFLICT' },
      }),
    } as unknown as SupabaseClient;

    await expect(
      upsertCloudKitchenState(
        mockClient,
        'user-1',
        {
          pantry: [],
          preferences: DEFAULT_PREFERENCES,
          saved_recipes: [],
          history: [],
          shopping_list: [],
          meal_plan: [],
          activity_log: [],
          theme_mode: 'system',
          version: 2,
          updated_at: new Date().toISOString(),
        },
        1
      )
    ).rejects.toBeInstanceOf(VersionConflictError);
  });

  it('withExponentialBackoff retries transient failures up to 3 times and stops immediately on VersionConflictError', async () => {
    let attempts = 0;
    const result = await withExponentialBackoff(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error('Transient network error');
        return 'ok';
      },
      3,
      5
    );
    expect(result).toBe('ok');
    expect(attempts).toBe(3);

    let conflictAttempts = 0;
    await expect(
      withExponentialBackoff(
        async () => {
          conflictAttempts += 1;
          throw new VersionConflictError();
        },
        3,
        5
      )
    ).rejects.toBeInstanceOf(VersionConflictError);
    expect(conflictAttempts).toBe(1);
  });

  it('keeps SUPABASE_SERVICE_ROLE_KEY strictly out of NEXT_PUBLIC env vars', () => {
    const publicKeys = Object.keys(process.env).filter((k) =>
      k.startsWith('NEXT_PUBLIC_')
    );
    for (const key of publicKeys) {
      expect(key).not.toContain('SERVICE_ROLE');
    }
  });
});
