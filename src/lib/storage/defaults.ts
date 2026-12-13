import { CookingPreferences, PantryItem } from '@/lib/types';

export interface MasalaBoxOption {
  id: string;
  label: string;
  allowance: number;
  unit: 'g' | 'piece';
}

export const DEFAULT_MASALA_BOX_IDS: string[] = [
  'mustard_seeds',
  'cumin_seeds',
  'turmeric_powder',
  'chilli_powder',
  'coriander_powder',
  'garam_masala',
];

export const MASALA_BOX_OPTIONS: MasalaBoxOption[] = [
  { id: 'mustard_seeds', label: 'Mustard seeds', allowance: 15, unit: 'g' },
  { id: 'cumin_seeds', label: 'Cumin seeds', allowance: 15, unit: 'g' },
  { id: 'turmeric_powder', label: 'Turmeric powder', allowance: 15, unit: 'g' },
  { id: 'chilli_powder', label: 'Red chilli powder', allowance: 15, unit: 'g' },
  { id: 'coriander_powder', label: 'Coriander powder', allowance: 20, unit: 'g' },
  { id: 'garam_masala', label: 'Garam masala', allowance: 15, unit: 'g' },
  { id: 'sambar_powder', label: 'Sambar powder', allowance: 20, unit: 'g' },
  { id: 'black_pepper', label: 'Black pepper', allowance: 15, unit: 'g' },
  { id: 'fennel_seeds', label: 'Fennel seeds', allowance: 15, unit: 'g' },
  { id: 'fenugreek_seeds', label: 'Fenugreek seeds', allowance: 10, unit: 'g' },
  { id: 'asafoetida', label: 'Asafoetida (Hing)', allowance: 5, unit: 'g' },
  { id: 'cinnamon', label: 'Cinnamon', allowance: 10, unit: 'g' },
  { id: 'cloves', label: 'Cloves', allowance: 10, unit: 'g' },
  { id: 'cardamom', label: 'Cardamom', allowance: 10, unit: 'g' },
  { id: 'bay_leaf', label: 'Bay leaf', allowance: 4, unit: 'piece' },
  { id: 'dry_red_chilli', label: 'Dry red chilli', allowance: 4, unit: 'piece' },
];

export const MASALA_BOX_ALLOWANCE_BY_ID: Record<string, number> = Object.fromEntries(
  MASALA_BOX_OPTIONS.map((o) => [o.id, o.allowance])
);

export const DEFAULT_PREFERENCES: CookingPreferences = {
  diet: 'vegetarian',
  allergies: [],
  excludedIngredientIds: [],
  maxCookingMinutes: 35,
  availableBurners: 2,
  assumeStaples: true,
  availableEquipment: ['pan', 'kadai', 'pressure_cooker', 'pot'],
  masalaBox: [...DEFAULT_MASALA_BOX_IDS],
};

export const SAMPLE_PANTRY: PantryItem[] = [
  { ingredientId: 'spinach', quantity: 100, unit: 'g', priority: 'Today' },
  { ingredientId: 'potato', quantity: 2, unit: 'piece', priority: 'Soon' },
  { ingredientId: 'tomato', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'onion', quantity: 2, unit: 'piece', priority: 'Normal' },
  { ingredientId: 'rice', quantity: 200, unit: 'g', priority: 'Normal' },
  { ingredientId: 'garlic', quantity: 4, unit: 'piece', priority: 'Normal' },
];
