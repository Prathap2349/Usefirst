import { PantryItem, Priority, RescueScoreBreakdown } from '@/lib/types';

const PRIORITY_WEIGHTS: Record<Priority, number> = {
  Today: 3,
  Soon: 2,
  Normal: 1,
};

/**
 * Computes the deterministic Ingredient Rescue Score (0-100) for a passing recipe.
 * Must only be called after all hard validation gates pass and on a non-empty pantry.
 */
export function calculateRescueScore(params: {
  pantry: PantryItem[];
  usedPantryIds: Set<string>;
  missingDistinctCount: number;
}): RescueScoreBreakdown {
  const { pantry, usedPantryIds, missingDistinctCount } = params;

  const soonItems = pantry.filter((item) => item.priority === 'Soon');
  const soonTotalCount = soonItems.length;
  const soonUsedCount = soonItems.filter((item) =>
    usedPantryIds.has(item.ingredientId)
  ).length;

  const useSoonScore =
    soonTotalCount === 0 ? 50 : 50 * (soonUsedCount / soonTotalCount);

  let totalWeight = 0;
  let usedWeight = 0;
  let pantryCoveredCount = 0;

  for (const item of pantry) {
    const w = PRIORITY_WEIGHTS[item.priority];
    totalWeight += w;
    if (usedPantryIds.has(item.ingredientId)) {
      usedWeight += w;
      pantryCoveredCount += 1;
    }
  }

  const weightedPantryScore =
    totalWeight === 0 ? 0 : 30 * (usedWeight / totalWeight);

  let missingScore = 0;
  if (missingDistinctCount === 0) {
    missingScore = 20;
  } else if (missingDistinctCount === 1) {
    missingScore = 10;
  } else {
    missingScore = 0;
  }

  const total = Math.round(useSoonScore + weightedPantryScore + missingScore);

  return {
    total,
    useSoonScore: Math.round(useSoonScore),
    weightedPantryScore: Math.round(weightedPantryScore),
    missingScore,
    soonUsedCount,
    soonTotalCount,
    pantryCoveredCount,
    pantryTotalCount: pantry.length,
    missingCount: missingDistinctCount,
  };
}
