import { AllergenTag } from '@/lib/types';

const ALLERGEN_STEP_KEYWORDS: Record<AllergenTag, string[]> = {
  peanut: ['peanut oil', 'peanut butter', 'peanuts', 'peanut', 'groundnuts', 'groundnut'],
  milk: ['milk', 'paneer', 'curd', 'yogurt', 'yoghurt', 'butter', 'ghee', 'cream', 'cheese', 'dahi'],
  egg: ['egg white', 'egg yolk', 'eggs', 'egg'],
  wheat: ['wheat', 'atta', 'maida', 'bread', 'semolina', 'rava', 'sooji', 'gluten', 'roti', 'chapati'],
  soy: ['soy sauce', 'soya sauce', 'soya', 'soy', 'tofu', 'edamame'],
  tree_nut: ['cashews', 'cashew', 'almonds', 'almond', 'walnut', 'pistachio', 'pista'],
  fish: ['fish', 'salmon', 'tuna', 'mackerel', 'sardine', 'pomfret'],
  shellfish: ['prawns', 'prawn', 'shrimp', 'crab', 'lobster'],
};

const NEGATION_PREFIX =
  "(?:do not|don't|never|avoid|skip|without|no|exclude|omit|free of)\\s+(?:adding\\s+|using\\s+|any\\s+)?(?:\\w+\\s+){0,2}";

const NON_DAIRY_PHRASES =
  /\b(?:coconut|almond|oat|soy|soya|rice|cashew)\s+milk\b|\b(?:peanut|almond|cashew|cocoa|shea)\s+butter\b/gi;

/**
 * Checks step text for positive mentions of any selected allergen.
 * Ignores explicitly negated phrases (e.g., "without peanuts", "do not add peanuts or peanut oil")
 * and non-dairy phrases like "coconut milk" or "peanut butter" when checking for milk.
 */
export function findAllergensInSteps(
  steps: string[],
  selectedAllergens: AllergenTag[]
): { allergen: AllergenTag; keyword: string }[] {
  if (selectedAllergens.length === 0 || steps.length === 0) {
    return [];
  }

  const hits: { allergen: AllergenTag; keyword: string }[] = [];
  const combinedSteps = steps.join(' \n ').toLowerCase();

  for (const allergen of selectedAllergens) {
    const keywords = ALLERGEN_STEP_KEYWORDS[allergen] ?? [];
    if (keywords.length === 0) continue;

    const escapedAll = keywords
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');

    // Strip negated allergen lists first (e.g. "do not add peanuts or peanut oil")
    const negListRegex = new RegExp(
      `${NEGATION_PREFIX}(?:${escapedAll})\\b(?:\\s*(?:,|or|and)\\s*(?:any\\s+)?(?:${escapedAll})\\b)*`,
      'gi'
    );
    let cleaned = combinedSteps.replace(negListRegex, ' ');
    if (allergen === 'milk') {
      cleaned = cleaned.replace(NON_DAIRY_PHRASES, ' ');
    }

    for (const kw of keywords) {
      const escapedKw = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const posRegex = new RegExp(`\\b${escapedKw}\\b`, 'i');
      if (posRegex.test(cleaned)) {
        hits.push({ allergen, keyword: kw });
        break;
      }
    }
  }

  return hits;
}
