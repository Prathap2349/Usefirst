import { describe, expect, it } from 'vitest';
import {
  levenshteinDistance,
  parseVoicePantryTranscript,
} from '@/lib/pantry/voiceParse';

describe('parseVoicePantryTranscript', () => {
  it('parses spoken quantities and units in English and Tamil', () => {
    const res = parseVoicePantryTranscript(
      '2 kg tomato, half litre milk, ஒரு கிலோ வெங்காயம்'
    );
    const tomato = res.find((r) => r.ingredient.id === 'tomato');
    const milk = res.find((r) => r.ingredient.id === 'milk');
    const onion = res.find((r) => r.ingredient.id === 'onion');

    expect(tomato).toBeDefined();
    expect(tomato?.quantity).toBe(2000);
    expect(tomato?.unit).toBe('g');
    expect(tomato?.confidence).toBe('high');

    expect(milk).toBeDefined();
    expect(milk?.quantity).toBe(500);
    expect(milk?.unit).toBe('ml');

    expect(onion).toBeDefined();
    expect(onion?.quantity).toBe(1000);
    expect(onion?.unit).toBe('g');
  });

  it('handles plurals and filler words cleanly', () => {
    const res = parseVoicePantryTranscript(
      'I have tomatoes and also onions and 3 potatoes in my kitchen'
    );
    expect(res.map((r) => r.ingredient.id)).toEqual(
      expect.arrayContaining(['tomato', 'onion', 'potato'])
    );
    const potato = res.find((r) => r.ingredient.id === 'potato');
    expect(potato?.quantity).toBe(3);
  });

  it('matches Tamil ingredient names written in English letters (Tanglish)', () => {
    const res = parseVoicePantryTranscript('thakkali, vengayam, poondu, muttai');
    expect(res.map((r) => r.ingredient.id)).toEqual(
      expect.arrayContaining(['tomato', 'onion', 'garlic', 'egg'])
    );
    expect(res.every((r) => r.confidence === 'high')).toBe(true);
  });

  it('applies Levenshtein <= 1 fuzzy matching only for words longer than 4 letters', () => {
    expect(levenshteinDistance('spinach', 'spinich')).toBe(1);
    const res = parseVoicePantryTranscript('spinich and tomatoe');
    const spinach = res.find((r) => r.ingredient.id === 'spinach');
    const tomato = res.find((r) => r.ingredient.id === 'tomato');

    expect(spinach).toBeDefined();
    expect(spinach?.confidence).toBe('medium');
    expect(tomato).toBeDefined();
    expect(tomato?.confidence).toBe('medium');

    // Short 4-letter typo should not fuzzy-match
    const shortRes = parseVoicePantryTranscript('milx');
    expect(shortRes).toHaveLength(0);
  });
});
