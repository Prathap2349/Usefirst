import {
  CANONICAL_INGREDIENTS,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import { CanonicalIngredient, Unit } from '@/lib/types';

export interface VoiceParsedIngredient {
  ingredient: CanonicalIngredient;
  quantity: number;
  unit: Unit;
  confidence: 'high' | 'medium';
  matchedPhrase?: string;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
  quarter: 0.25,
  // Tamil number words
  ஒரு: 1,
  ஒன்று: 1,
  இரண்டு: 2,
  ரெண்டு: 2,
  மூன்று: 3,
  மூணு: 3,
  நான்கு: 4,
  நாலு: 4,
  ஐந்து: 5,
  அஞ்சு: 5,
  அரை: 0.5,
  கால்: 0.25,
  முக்கால்: 0.75,
  // Tanglish number words
  oru: 1,
  rendu: 2,
  moonu: 3,
  naalu: 4,
  anju: 5,
  arai: 0.5,
  kaal: 0.25,
  // Hindi number words
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  आधा: 0.5,
  पाव: 0.25,
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  paanch: 5,
  aadha: 0.5,
  // Telugu number words
  ఒక: 1,
  ఒకటి: 1,
  రెండు: 2,
  మూడు: 3,
  నాలుగు: 4,
  ఐదు: 5,
  అర: 0.5,
  // Malayalam number words
  ഒരു: 1,
  ഒന്ന്: 1,
  രണ്ട്: 2,
  മൂന്ന്: 3,
  നാല്: 4,
  അഞ്ച്: 5,
  അര: 0.5,
  // Kannada number words
  ಒಂದು: 1,
  ಎರಡು: 2,
  ಮೂರು: 3,
  ನಾಲ್ಕು: 4,
  ಐದು: 5,
  ಅರ್ಧ: 0.5,
};

const UNIT_CONVERSIONS: Record<string, { unit: Unit; multiplier: number }> = {
  kg: { unit: 'g', multiplier: 1000 },
  kilo: { unit: 'g', multiplier: 1000 },
  kilos: { unit: 'g', multiplier: 1000 },
  kilogram: { unit: 'g', multiplier: 1000 },
  kilograms: { unit: 'g', multiplier: 1000 },
  கிலோ: { unit: 'g', multiplier: 1000 },
  किलो: { unit: 'g', multiplier: 1000 },
  किलोग्राम: { unit: 'g', multiplier: 1000 },
  కిలో: { unit: 'g', multiplier: 1000 },
  కిలోగ్రామ్: { unit: 'g', multiplier: 1000 },
  കിലോ: { unit: 'g', multiplier: 1000 },
  കിലോഗ്രാം: { unit: 'g', multiplier: 1000 },
  ಕಿಲೋ: { unit: 'g', multiplier: 1000 },
  ಕೆಜಿ: { unit: 'g', multiplier: 1000 },
  g: { unit: 'g', multiplier: 1 },
  gm: { unit: 'g', multiplier: 1 },
  gms: { unit: 'g', multiplier: 1 },
  gram: { unit: 'g', multiplier: 1 },
  grams: { unit: 'g', multiplier: 1 },
  கிராம்: { unit: 'g', multiplier: 1 },
  ग्राम: { unit: 'g', multiplier: 1 },
  గ్రాము: { unit: 'g', multiplier: 1 },
  గ్రాములు: { unit: 'g', multiplier: 1 },
  ഗ്രാം: { unit: 'g', multiplier: 1 },
  ಗ್ರಾಂ: { unit: 'g', multiplier: 1 },
  l: { unit: 'ml', multiplier: 1000 },
  litre: { unit: 'ml', multiplier: 1000 },
  litres: { unit: 'ml', multiplier: 1000 },
  liter: { unit: 'ml', multiplier: 1000 },
  liters: { unit: 'ml', multiplier: 1000 },
  லிட்டர்: { unit: 'ml', multiplier: 1000 },
  लीटर: { unit: 'ml', multiplier: 1000 },
  లీటర్: { unit: 'ml', multiplier: 1000 },
  ലിറ്റർ: { unit: 'ml', multiplier: 1000 },
  ಲೀಟರ್: { unit: 'ml', multiplier: 1000 },
  ml: { unit: 'ml', multiplier: 1 },
  மில்லி: { unit: 'ml', multiplier: 1 },
  मिली: { unit: 'ml', multiplier: 1 },
  మిల్లీ: { unit: 'ml', multiplier: 1 },
  മില്ലി: { unit: 'ml', multiplier: 1 },
  ಮಿಲಿ: { unit: 'ml', multiplier: 1 },
  cup: { unit: 'ml', multiplier: 200 },
  cups: { unit: 'ml', multiplier: 200 },
  tbsp: { unit: 'ml', multiplier: 15 },
  tsp: { unit: 'ml', multiplier: 5 },
  piece: { unit: 'piece', multiplier: 1 },
  pieces: { unit: 'piece', multiplier: 1 },
  pcs: { unit: 'piece', multiplier: 1 },
  pc: { unit: 'piece', multiplier: 1 },
  nos: { unit: 'piece', multiplier: 1 },
};

const FILLER_WORDS = new Set([
  'and',
  'also',
  'plus',
  'with',
  'i',
  'have',
  'we',
  'got',
  'some',
  'there',
  'is',
  'are',
  'please',
  'add',
  'need',
  'want',
  'of',
  'in',
  'my',
  'fridge',
  'pantry',
  'kitchen',
  'மற்றும்',
  'அப்புறம்',
  'கொஞ்சம்',
  'உள்ளது',
  'और',
  'भी',
  'पास',
  'है',
  'మరియు',
  'కూడా',
  'ఉంది',
  'കൂടാതെ',
  'ഉണ്ട്',
  'ಮತ್ತು',
  'ಇದೆ',
]);

// Common Tamil ingredient names written in English letters (Tanglish)
const TANGLISH_TO_ENGLISH: Record<string, string> = {
  thakkali: 'tomato',
  thakali: 'tomato',
  vengayam: 'onion',
  venkayam: 'onion',
  chinna: 'shallots',
  urulaikizhangu: 'potato',
  urulakizhangu: 'potato',
  urulai: 'potato',
  poondu: 'garlic',
  pundu: 'garlic',
  inji: 'ginger',
  milagai: 'green chilli',
  pachai: 'green chilli',
  keerai: 'spinach',
  palak: 'spinach',
  arisi: 'rice',
  saadam: 'rice',
  paal: 'milk',
  pal: 'milk',
  thayir: 'curd',
  tayir: 'curd',
  muttai: 'egg',
  mutta: 'egg',
  kozhi: 'chicken',
  kari: 'mutton',
  meen: 'fish',
  eral: 'prawns',
  paruppu: 'toor dal',
  thengai: 'coconut',
  tengai: 'coconut',
  karuveppilai: 'curry leaves',
  kariveppilai: 'curry leaves',
  kothamalli: 'coriander leaves',
  pudina: 'mint leaves',
  vendakkai: 'okra',
  kathirikai: 'brinjal',
  kudaimilagai: 'capsicum',
  pattani: 'green peas',
  kadugu: 'mustard seeds',
  jeeragam: 'cumin seeds',
  manjal: 'turmeric powder',
  ney: 'ghee',
  ennai: 'cooking oil',
  uppu: 'salt',
};

function singularizeWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith('oes') && word.length > 4) {
    return word.slice(0, -2);
  }
  if (word.endsWith('es') && word.length > 4 && !word.endsWith('leaves')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('peas') && !word.endsWith('leaves')) {
    return word.slice(0, -1);
  }
  return word;
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

function resolveWithPluralsAndTanglish(phrase: string): {
  ingredient: CanonicalIngredient;
  confidence: 'high' | 'medium';
} | null {
  const mappedTanglish = TANGLISH_TO_ENGLISH[phrase] ?? phrase;
  const direct = resolveIngredientAlias(mappedTanglish);
  if (direct.status === 'matched') {
    return { ingredient: direct.ingredient, confidence: 'high' };
  }

  const words = mappedTanglish.split(' ').map(singularizeWord);
  const singularPhrase = words.join(' ');
  if (singularPhrase !== mappedTanglish) {
    const singularRes = resolveIngredientAlias(singularPhrase);
    if (singularRes.status === 'matched') {
      return { ingredient: singularRes.ingredient, confidence: 'high' };
    }
  }

  // Fuzzy match only for single English-script words longer than 4 letters (Levenshtein <= 1)
  if (!singularPhrase.includes(' ') && singularPhrase.length > 4 && /^[a-z]+$/.test(singularPhrase)) {
    let best: CanonicalIngredient | null = null;
    for (const ing of CANONICAL_INGREDIENTS) {
      const candidates = [ing.name.toLowerCase(), ...ing.aliases.map((a) => a.toLowerCase())];
      for (const cand of candidates) {
        if (cand.includes(' ') || cand.length <= 4) continue;
        if (levenshteinDistance(singularPhrase, cand) <= 1) {
          if (best && best.id !== ing.id) {
            return null; // Ambiguous fuzzy match
          }
          best = ing;
          break;
        }
      }
    }
    if (best) {
      return { ingredient: best, confidence: 'medium' };
    }
  }

  return null;
}

function defaultQtyFor(ing: CanonicalIngredient): number {
  if (ing.defaultUnit === 'g') return 100;
  if (ing.defaultUnit === 'ml') return 100;
  return 2;
}

function parseLeadingQtyAndUnit(
  tokens: string[],
  endIdx: number
): { quantity: number; unit?: Unit } | null {
  if (endIdx < 0) return null;
  let qty: number | null = null;
  let unitSpec: { unit: Unit; multiplier: number } | undefined;

  const t1 = tokens[endIdx];
  const t0 = endIdx > 0 ? tokens[endIdx - 1] : undefined;

  // Pattern: "<qty> <unit>" e.g. "2 kg" or "half litre"
  if (t1 && UNIT_CONVERSIONS[t1] && t0) {
    const num = Number(t0);
    const parsedNum = Number.isFinite(num) && num > 0 ? num : NUMBER_WORDS[t0];
    if (parsedNum && parsedNum > 0) {
      qty = parsedNum;
      unitSpec = UNIT_CONVERSIONS[t1];
    }
  } else if (t1) {
    // Pattern: "2kg" or "500g" attached
    const attached = t1.match(/^(\d+(?:\.\d+)?)(kg|g|gm|gms|ml|l|pcs|pc)$/);
    if (attached) {
      qty = Number(attached[1]);
      unitSpec = UNIT_CONVERSIONS[attached[2]];
    } else {
      // Pattern: "<qty>" alone e.g. "3 tomatoes"
      const num = Number(t1);
      const parsedNum = Number.isFinite(num) && num > 0 ? num : NUMBER_WORDS[t1];
      if (parsedNum && parsedNum > 0) {
        qty = parsedNum;
      }
    }
  }

  if (!qty || !Number.isFinite(qty) || qty <= 0) return null;
  if (unitSpec) {
    return {
      quantity: Number((qty * unitSpec.multiplier).toFixed(3)),
      unit: unitSpec.unit,
    };
  }
  return { quantity: Number(qty.toFixed(3)) };
}

/**
 * Parses a spoken or typed transcript (English, Tamil, or Tanglish) into unique
 * canonical ingredients with quantities, units, and confidence for user confirmation.
 */
export function parseVoicePantryTranscript(
  transcript: string
): VoiceParsedIngredient[] {
  const cleaned = transcript
    .trim()
    .toLowerCase()
    .replace(/[,.;!?]+/g, ' , ');
  if (!cleaned) return [];

  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const tokens = rawTokens.filter((t) => !FILLER_WORDS.has(t));
  const found = new Map<string, VoiceParsedIngredient>();
  const consumedIndices = new Set<number>();

  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i <= tokens.length - n; i++) {
      let skip = false;
      for (let k = i; k < i + n; k++) {
        if (consumedIndices.has(k) || tokens[k] === ',') {
          skip = true;
          break;
        }
      }
      if (skip) continue;

      const phrase = tokens.slice(i, i + n).join(' ');
      if (NUMBER_WORDS[phrase] !== undefined || UNIT_CONVERSIONS[phrase] !== undefined || /^\d+(?:\.\d+)?$/.test(phrase)) {
        continue;
      }

      const resolved = resolveWithPluralsAndTanglish(phrase);
      if (resolved && !found.has(resolved.ingredient.id)) {
        for (let k = i; k < i + n; k++) consumedIndices.add(k);

        const qtyInfo = parseLeadingQtyAndUnit(tokens, i - 1);
        const unit = qtyInfo?.unit ?? resolved.ingredient.defaultUnit;
        const quantity = qtyInfo?.quantity ?? defaultQtyFor(resolved.ingredient);

        found.set(resolved.ingredient.id, {
          ingredient: resolved.ingredient,
          quantity,
          unit,
          confidence: resolved.confidence,
          matchedPhrase: phrase,
        });
      }
    }
  }

  return Array.from(found.values());
}
