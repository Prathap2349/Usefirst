import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import { GENERIC_COOKING_WORDS } from '@/lib/recipes/genericWords';
import { RequestIntent } from '@/lib/recipes/requestIntent';
import { RecipeCandidate, ValidatedRecipeEntry } from '@/lib/types';

export function normalizeRecipeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeName(name: string): Set<string> {
  return new Set(
    normalizeRecipeName(name)
      .split(' ')
      .filter((t) => t.length > 1)
  );
}

/**
 * Scores 0-100 how well a recipe candidate matches the user's specific dish request.
 * Returns 50 for generic requests so all candidates are treated equally on intent.
 */
export function requestMatchScore(
  candidate: RecipeCandidate,
  intent: RequestIntent
): number {
  if (intent.kind === 'generic') {
    return 50;
  }

  const candidateText = [
    candidate.name,
    candidate.nameTa ?? '',
    candidate.description,
  ]
    .join(' ')
    .toLowerCase();

  const candidateIngredientIds = new Set<string>();
  for (const ing of candidate.ingredients) {
    const res = resolveIngredientAlias(ing.ingredientName);
    if (res.status === 'matched') {
      candidateIngredientIds.add(res.ingredient.id);
    }
  }

  let totalSignals = 0;
  let matchedSignals = 0;

  // Weight requested ingredient IDs (each counts 2 signals: ingredient list + title/desc)
  for (const reqId of intent.requestedIngredientIds) {
    totalSignals += 2;
    if (candidateIngredientIds.has(reqId)) {
      matchedSignals += 2;
    }
  }

  // Dish keywords in title/description/nameTa
  for (const kw of intent.dishKeywords) {
    totalSignals += 1;
    if (candidateText.includes(kw)) {
      matchedSignals += 1;
    }
  }

  if (totalSignals === 0) {
    return 50;
  }

  return Math.round((matchedSignals / totalSignals) * 100);
}

/**
 * Scores 0-100 based on novelty compared to recently shown recipe names.
 * 0 if identical normalized name, lower by Jaccard token overlap if similar, 100 if fresh.
 */
export function noveltyScore(
  candidate: RecipeCandidate,
  recentRecipeNames: string[] = []
): number {
  if (recentRecipeNames.length === 0) {
    return 100;
  }

  const normCandidate = normalizeRecipeName(candidate.name);
  const candTokens = tokenizeName(candidate.name);
  let maxSimilarity = 0;

  for (const recent of recentRecipeNames) {
    const normRecent = normalizeRecipeName(recent);
    if (!normRecent) continue;
    if (normCandidate === normRecent) {
      return 0;
    }
    const recentTokens = tokenizeName(recent);
    if (candTokens.size === 0 || recentTokens.size === 0) continue;

    let intersection = 0;
    for (const t of candTokens) {
      if (recentTokens.has(t)) intersection += 1;
    }
    const union = candTokens.size + recentTokens.size - intersection;
    const sim = union === 0 ? 0 : intersection / union;
    if (sim > maxSimilarity) {
      maxSimilarity = sim;
    }
  }

  return Math.round((1 - maxSimilarity) * 100);
}

function computeFinalRank(params: {
  match: number;
  rescueScore: number;
  novelty: number;
  kind: 'generic' | 'specific';
}): number {
  const { match, rescueScore, novelty, kind } = params;
  if (kind === 'generic') {
    return Number((0.7 * rescueScore + 0.3 * novelty).toFixed(2));
  }
  return Number(
    (0.5 * match + 0.35 * rescueScore + 0.15 * novelty).toFixed(2)
  );
}

/**
 * Returns true ONLY when the recipe name contains at least one core (non-generic)
 * keyword or requested main-ingredient name from the user's specific request.
 * Generic words like "soup" or "curry" alone never earn the badge.
 */
export function isClosestToRequest(
  candidate: RecipeCandidate,
  intent: RequestIntent
): boolean {
  if (intent.kind !== 'specific') return false;

  const coreKeywords = intent.dishKeywords.filter(
    (kw) => kw.length > 1 && !GENERIC_COOKING_WORDS.has(kw.toLowerCase())
  );
  if (coreKeywords.length === 0) return false;

  const normTitle = normalizeRecipeName(candidate.name);
  const titleTokens = new Set(normTitle.split(' ').filter(Boolean));
  return coreKeywords.some(
    (kw) => titleTokens.has(kw.toLowerCase()) || normTitle.includes(kw.toLowerCase())
  );
}

export interface RatedRecipeHint {
  name: string;
  rating: number;
}

function nameSimilarity(a: string, b: string): number {
  const normA = normalizeRecipeName(a);
  const normB = normalizeRecipeName(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  const tokA = tokenizeName(a);
  const tokB = tokenizeName(b);
  if (tokA.size === 0 || tokB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokA) {
    if (tokB.has(t)) intersection += 1;
  }
  const union = tokA.size + tokB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function rankValidatedEntries(
  entries: ValidatedRecipeEntry[],
  intent: RequestIntent,
  recentRecipeNames: string[] = [],
  ratedRecipes: RatedRecipeHint[] = []
): ValidatedRecipeEntry[] {
  const lowRated = ratedRecipes.filter((r) => r.rating <= 2);
  const highRated = ratedRecipes.filter((r) => r.rating >= 4);

  const filtered =
    lowRated.length === 0
      ? entries
      : entries.filter(
          (entry) =>
            !lowRated.some(
              (r) => nameSimilarity(entry.candidate.name, r.name) >= 0.75
            )
        );

  const withRanks = filtered.map((entry) => {
    const match = requestMatchScore(entry.candidate, intent);
    const novelty = noveltyScore(entry.candidate, recentRecipeNames);
    const baseFinal = computeFinalRank({
      match,
      rescueScore: entry.validation.score.total,
      novelty,
      kind: intent.kind,
    });

    let ratingBoost = 0;
    for (const r of highRated) {
      const sim = nameSimilarity(entry.candidate.name, r.name);
      if (sim > 0) {
        ratingBoost = Math.max(
          ratingBoost,
          Number((sim * (r.rating === 5 ? 15 : 10)).toFixed(2))
        );
      }
    }

    const final = Number((baseFinal + ratingBoost).toFixed(2));
    return {
      ...entry,
      rank: { match, novelty, final },
      isClosestToRequest: isClosestToRequest(entry.candidate, intent),
    };
  });

  withRanks.sort((a, b) => {
    const ra = a.rank!;
    const rb = b.rank!;
    if (rb.final !== ra.final) return rb.final - ra.final;
    if (rb.match !== ra.match) return rb.match - ra.match;
    if (b.validation.score.total !== a.validation.score.total) {
      return b.validation.score.total - a.validation.score.total;
    }
    return a.candidate.name.localeCompare(b.candidate.name);
  });

  return withRanks;
}
