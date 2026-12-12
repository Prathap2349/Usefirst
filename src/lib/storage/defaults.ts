import { CookingPreferences, PantryItem } from '@/lib/types';

export const DEFAULT_PREFERENCES: CookingPreferences = {
  diet: 'vegetarian',
  allergies: [],
  excludedIngredientIds: [],
  maxCookingMinutes: 35,
  availableBurners: 2,
  assumeStaples: true,
  availableEquipment: ['pan', 'kadai', 'pressure_cooker', 'pot'],
};

export const SAMPLE_PANTRY: PantryItem[] = [
  { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today' },
  { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Soon' },
  { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
  { ingredientId: 'garlic', quantity: 4, unit: 'piece', priority: 'Normal' },
];
