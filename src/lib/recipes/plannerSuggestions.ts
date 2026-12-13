import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import { normalizeRecipeName } from '@/lib/recipes/ranking';
import {
  DayOfWeek,
  HistoryRecord,
  MealSlotType,
  PantryItem,
  PlannedMeal,
  RecipeCandidate,
  SavedRecipeRecord,
} from '@/lib/types';

export interface SuggestedMealSlot {
  day: DayOfWeek;
  slot: MealSlotType;
  recipeName: string;
  recipeSignature?: string;
  candidate?: RecipeCandidate;
}

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function scoreCandidateForPantry(
  candidate: RecipeCandidate,
  pantry: PantryItem[]
): number {
  const pantryMap = new Map(pantry.map((p) => [p.ingredientId, p]));
  let score = 0;

  for (const ing of candidate.ingredients) {
    const res = resolveIngredientAlias(ing.ingredientName);
    if (res.status !== 'matched') continue;
    const item = pantryMap.get(res.ingredient.id);
    if (!item) continue;
    if (item.priority === 'Today') score += 5;
    else if (item.priority === 'Soon') score += 3;
    else score += 1;
  }
  return score;
}

/**
 * Deterministically suggests meals for empty lunch/dinner slots across the week
 * using the user's saved recipes and accepted history, prioritizing Today/Soon
 * pantry items and avoiding consecutive-day repeats.
 */
export function suggestWeeklyPlan(params: {
  savedRecipes: SavedRecipeRecord[];
  history: HistoryRecord[];
  pantry: PantryItem[];
  existingPlan: PlannedMeal[];
  slots?: MealSlotType[];
}): SuggestedMealSlot[] {
  const targetSlots: MealSlotType[] = params.slots ?? ['lunch', 'dinner'];

  // Collect unique valid candidates from savedRecipes + accepted history
  const poolMap = new Map<
    string,
    {
      name: string;
      signature?: string;
      candidate: RecipeCandidate;
      score: number;
    }
  >();

  for (const s of params.savedRecipes) {
    const key = normalizeRecipeName(s.candidate.name);
    if (!poolMap.has(key)) {
      poolMap.set(key, {
        name: s.candidate.name,
        signature: s.signature,
        candidate: s.candidate,
        score:
          scoreCandidateForPantry(s.candidate, params.pantry) +
          (s.isFavourite ? 2 : 0),
      });
    }
  }

  for (const h of params.history) {
    if (h.status !== 'accepted') continue;
    const cand = h.candidate as RecipeCandidate | undefined;
    if (!cand?.name || !Array.isArray(cand.ingredients) || !Array.isArray(cand.steps)) {
      continue;
    }
    const key = normalizeRecipeName(cand.name);
    if (!poolMap.has(key)) {
      poolMap.set(key, {
        name: cand.name,
        candidate: cand,
        score: scoreCandidateForPantry(cand, params.pantry),
      });
    }
  }

  const pool = Array.from(poolMap.values()).sort((a, b) => b.score - a.score);
  if (pool.length === 0) return [];

  const occupied = new Set(
    params.existingPlan.map((m) => `${m.day}:${m.slot}`)
  );

  const suggestions: SuggestedMealSlot[] = [];
  let lastPickedKey = '';
  let idx = 0;

  for (const day of DAYS) {
    for (const slot of targetSlots) {
      if (occupied.has(`${day}:${slot}`)) continue;

      // Pick next recipe avoiding immediate repeat when pool has >1 item
      let chosen = pool[idx % pool.length];
      if (pool.length > 1 && normalizeRecipeName(chosen.name) === lastPickedKey) {
        idx += 1;
        chosen = pool[idx % pool.length];
      }

      suggestions.push({
        day,
        slot,
        recipeName: chosen.name,
        recipeSignature: chosen.signature,
        candidate: chosen.candidate,
      });
      lastPickedKey = normalizeRecipeName(chosen.name);
      idx += 1;
    }
  }

  return suggestions;
}
