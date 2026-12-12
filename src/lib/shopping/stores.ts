import {
  INGREDIENT_BY_ID,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import { ShoppingListItem } from '@/lib/types';

export type GroceryStoreId =
  | 'blinkit'
  | 'zepto'
  | 'instamart'
  | 'bigbasket'
  | 'amazon';

export interface GroceryStore {
  id: GroceryStoreId;
  label: string;
  buildSearchUrl: (itemName: string) => string;
}

export const GROCERY_STORES: GroceryStore[] = [
  {
    id: 'blinkit',
    label: 'Blinkit',
    buildSearchUrl: (itemName: string) =>
      `https://blinkit.com/s/?q=${encodeURIComponent(itemName.trim())}`,
  },
  {
    id: 'zepto',
    label: 'Zepto',
    buildSearchUrl: (itemName: string) =>
      `https://www.zeptonow.com/search?query=${encodeURIComponent(itemName.trim())}`,
  },
  {
    id: 'instamart',
    label: 'Swiggy Instamart',
    buildSearchUrl: (itemName: string) =>
      `https://www.swiggy.com/instamart/search?query=${encodeURIComponent(itemName.trim())}`,
  },
  {
    id: 'bigbasket',
    label: 'BigBasket',
    buildSearchUrl: (itemName: string) =>
      `https://www.bigbasket.com/ps/?q=${encodeURIComponent(itemName.trim())}`,
  },
  {
    id: 'amazon',
    label: 'Amazon.in',
    buildSearchUrl: (itemName: string) =>
      `https://www.amazon.in/s?k=${encodeURIComponent(itemName.trim())}`,
  },
];

export function getGroceryStoreById(id: string | null | undefined): GroceryStore {
  return GROCERY_STORES.find((s) => s.id === id) ?? GROCERY_STORES[0];
}

/**
 * Returns the canonical English ingredient name from the dictionary whenever possible,
 * avoiding Tamil aliases so Indian grocery store searches match reliably.
 */
export function getEnglishStoreQuery(
  item: Pick<ShoppingListItem, 'ingredientId' | 'name'>
): string {
  if (item.ingredientId) {
    const byId = INGREDIENT_BY_ID.get(item.ingredientId);
    if (byId?.name) return byId.name;
  }
  const resolved = resolveIngredientAlias(item.name);
  if (resolved.status === 'matched') {
    return resolved.ingredient.name;
  }
  return item.name.trim();
}

export function formatShoppingListText(items: ShoppingListItem[]): string {
  const unchecked = items.filter((item) => !item.purchased);
  const target = unchecked.length > 0 ? unchecked : items;
  if (target.length === 0) return '';

  const lines = target.map(
    (item) => `- ${getEnglishStoreQuery(item)} (${item.quantity} ${item.unit})`
  );
  return `UseFirst Shopping List:\n${lines.join('\n')}`;
}

export function buildWhatsAppShareUrl(items: ShoppingListItem[]): string {
  const text = formatShoppingListText(items);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
