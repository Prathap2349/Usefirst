import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppShareUrl,
  formatShoppingListText,
  getEnglishStoreQuery,
  getGroceryStoreById,
  GROCERY_STORES,
} from '@/lib/shopping/stores';
import { ShoppingListItem } from '@/lib/types';

describe('Grocery stores & Order online helpers', () => {
  it('exports all 5 required stores with valid https search URLs', () => {
    expect(GROCERY_STORES.map((s) => s.id)).toEqual([
      'blinkit',
      'zepto',
      'instamart',
      'bigbasket',
      'amazon',
    ]);

    for (const store of GROCERY_STORES) {
      const url = store.buildSearchUrl('Green chilli & tomato');
      expect(url.startsWith('https://')).toBe(true);
      expect(url).toContain(encodeURIComponent('Green chilli & tomato'));
    }

    expect(getGroceryStoreById('blinkit').buildSearchUrl('Tomato')).toBe(
      'https://blinkit.com/s/?q=Tomato'
    );
    expect(getGroceryStoreById('zepto').buildSearchUrl('Tomato')).toBe(
      'https://www.zeptonow.com/search?query=Tomato'
    );
    expect(getGroceryStoreById('instamart').buildSearchUrl('Tomato')).toBe(
      'https://www.swiggy.com/instamart/search?query=Tomato'
    );
    expect(getGroceryStoreById('bigbasket').buildSearchUrl('Tomato')).toBe(
      'https://www.bigbasket.com/ps/?q=Tomato'
    );
    expect(getGroceryStoreById('amazon').buildSearchUrl('Tomato')).toBe(
      'https://www.amazon.in/s?k=Tomato'
    );
  });

  it('falls back to Blinkit for unknown store IDs', () => {
    expect(getGroceryStoreById('unknown').id).toBe('blinkit');
    expect(getGroceryStoreById(null).id).toBe('blinkit');
  });

  it('resolves canonical English ingredient name instead of Tamil aliases', () => {
    expect(
      getEnglishStoreQuery({ ingredientId: 'tomato', name: 'தக்காளி' })
    ).toBe('Tomato');
    expect(getEnglishStoreQuery({ name: 'வெங்காயம்' })).toBe('Onion');
    expect(getEnglishStoreQuery({ name: 'Custom Masala Pack' })).toBe(
      'Custom Masala Pack'
    );
  });

  it('formats unchecked shopping items and builds a valid wa.me share URL', () => {
    const items: ShoppingListItem[] = [
      {
        id: '1',
        ingredientId: 'tomato',
        name: 'தக்காளி',
        quantity: 2,
        unit: 'piece',
        category: 'vegetable',
        purchased: false,
        addedAt: '2026-12-12T00:00:00Z',
      },
      {
        id: '2',
        ingredientId: 'onion',
        name: 'Onion',
        quantity: 1,
        unit: 'piece',
        category: 'vegetable',
        purchased: true,
        addedAt: '2026-12-12T00:00:00Z',
      },
    ];

    const text = formatShoppingListText(items);
    expect(text).toContain('UseFirst Shopping List:');
    expect(text).toContain('- Tomato (2 piece)');
    expect(text).not.toContain('Onion');

    const waUrl = buildWhatsAppShareUrl(items);
    expect(waUrl.startsWith('https://wa.me/?text=')).toBe(true);
    expect(waUrl).toContain(encodeURIComponent('Tomato (2 piece)'));
  });
});
