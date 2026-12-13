import { describe, expect, it } from 'vitest';
import { parseVoicePantryTranscript } from '@/lib/pantry/voiceParse';

describe('Phase 3 — Voice pantry transcript parser (English & Tamil)', () => {
  it('parses English spoken ingredients into canonical pantry items', () => {
    const items = parseVoicePantryTranscript(
      'I have tomato, onion, curry leaves, and spinach'
    );
    const ids = items.map((i) => i.ingredient.id);
    expect(ids).toContain('tomato');
    expect(ids).toContain('onion');
    expect(ids).toContain('curry_leaves');
    expect(ids).toContain('spinach');
  });

  it('parses Tamil spoken ingredients into canonical pantry items', () => {
    const items = parseVoicePantryTranscript('தக்காளி வெங்காயம்');
    const ids = items.map((i) => i.ingredient.id);
    expect(ids).toContain('tomato');
    expect(ids).toContain('onion');
  });

  it('returns empty array when no supported ingredients are found', () => {
    expect(parseVoicePantryTranscript('hello good morning')).toEqual([]);
  });
});
