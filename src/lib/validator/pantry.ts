import { INGREDIENT_BY_ID } from '@/lib/ingredients/dictionary';
import { PantryItem, Priority } from '@/lib/types';

const PRIORITY_RANK: Record<Priority, number> = {
  Today: 3,
  Soon: 2,
  Normal: 1,
};

export interface NormalizedPantryResult {
  items: PantryItem[];
  errors: string[];
}

/**
 * Validates and merges duplicate pantry entries by canonical ID.
 * Sums quantities and preserves the highest urgency (Today > Soon > Normal).
 */
export function normalizePantry(rawItems: PantryItem[]): NormalizedPantryResult {
  const merged = new Map<string, PantryItem>();
  const errors: string[] = [];

  for (const item of rawItems) {
    const canonical = INGREDIENT_BY_ID.get(item.ingredientId);
    if (!canonical) {
      errors.push(`Unknown pantry ingredient: ${item.ingredientId}`);
      continue;
    }

    if (
      typeof item.quantity !== 'number' ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0
    ) {
      errors.push(`Invalid quantity for ${canonical.name}.`);
      continue;
    }

    if (item.unit !== canonical.defaultUnit) {
      errors.push(
        `Unit mismatch for ${canonical.name}: expected ${canonical.defaultUnit}, got ${item.unit}.`
      );
      continue;
    }

    const existing = merged.get(canonical.id);
    if (existing) {
      existing.quantity = Number((existing.quantity + item.quantity).toFixed(3));
      if (PRIORITY_RANK[item.priority] > PRIORITY_RANK[existing.priority]) {
        existing.priority = item.priority;
      }
    } else {
      merged.set(canonical.id, {
        ingredientId: canonical.id,
        quantity: item.quantity,
        unit: canonical.defaultUnit,
        priority: item.priority,
      });
    }
  }

  return {
    items: Array.from(merged.values()),
    errors,
  };
}
