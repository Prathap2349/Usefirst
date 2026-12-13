export type Unit = 'piece' | 'g' | 'ml';

export type Priority = 'Today' | 'Soon' | 'Normal';

export type DietPreference = 'vegetarian' | 'egg' | 'non_vegetarian';

export type AllergenTag =
  | 'peanut'
  | 'milk'
  | 'egg'
  | 'wheat'
  | 'soy'
  | 'tree_nut'
  | 'fish'
  | 'shellfish';

export type IngredientCategory =
  | 'vegetable'
  | 'leafy_herb'
  | 'grain_lentil'
  | 'dairy_protein'
  | 'spice_condiment'
  | 'nut_seed'
  | 'oil_liquid';

export interface CanonicalIngredient {
  id: string;
  name: string;
  nameTa: string;
  aliases: string[];
  defaultUnit: Unit;
  category: IngredientCategory;
  allergens: AllergenTag[];
  dietClassification: DietPreference;
  isStaple: boolean;
  stapleAllowance?: number;
  defaultPurchaseQuantity?: number;
}

export interface PantryItem {
  ingredientId: string;
  quantity: number;
  unit: Unit;
  priority: Priority;
  expiryDate?: string;
  addedAt?: string;
  isLow?: boolean;
}

export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'desserts';

export type CuisinePreference =
  | 'general_indian'
  | 'south_indian'
  | 'tamil_home'
  | 'north_indian';

export interface CookingPreferences {
  diet: DietPreference;
  allergies: AllergenTag[];
  excludedIngredientIds: string[];
  maxCookingMinutes: number;
  availableBurners: number;
  assumeStaples: boolean;
  availableEquipment?: string[];
  mealCategory?: MealCategory;
  cuisine?: CuisinePreference;
  defaultServings?: number;
  masalaBox?: string[];
  uiLanguage?: UiLanguage;
}

interface RecipeIngredientInput {
  ingredientName: string;
  quantity: number;
  unit: string;
}

export interface RecipeCandidate {
  name: string;
  nameTa?: string;
  description: string;
  servings: number;
  cookingMinutes: number;
  maxConcurrentBurners: number;
  requiredEquipment: string[];
  ingredients: RecipeIngredientInput[];
  steps: string[];
}

export type ValidationReasonCode =
  | 'INVALID_SCHEMA'
  | 'UNKNOWN_INGREDIENT'
  | 'DIET_MISMATCH'
  | 'ALLERGEN_PRESENT'
  | 'EXCLUDED_INGREDIENT'
  | 'UNIT_UNSUPPORTED'
  | 'UNIT_MISMATCH'
  | 'INVALID_QUANTITY'
  | 'MISSING_INGREDIENT'
  | 'INSUFFICIENT_QUANTITY'
  | 'TOO_MANY_MISSING'
  | 'URGENT_INGREDIENT_NOT_USED'
  | 'TIME_LIMIT_EXCEEDED'
  | 'EQUIPMENT_UNAVAILABLE'
  | 'EMPTY_INVENTORY'
  | 'STAPLE_LIMIT_EXCEEDED'
  | 'INVALID_SERVINGS'
  | 'VALIDATION_PASSED';

export interface IngredientShortfall {
  ingredientId: string;
  name: string;
  required: number;
  available: number;
  shortfall: number;
  unit: Unit;
}

export interface MissingIngredientDetail {
  ingredientId: string;
  name: string;
  required: number;
  unit: Unit;
}

export interface UsedIngredientDetail {
  ingredientId: string;
  name: string;
  required: number;
  available: number;
  unit: Unit;
  priority?: Priority;
  isStapleAssumed?: boolean;
}

export interface RescueScoreBreakdown {
  total: number;
  useSoonScore: number;
  weightedPantryScore: number;
  missingScore: number;
  soonUsedCount: number;
  soonTotalCount: number;
  pantryCoveredCount: number;
  pantryTotalCount: number;
  missingCount: number;
}

interface ValidationPassResult {
  passed: true;
  reasonCodes: ['VALIDATION_PASSED'];
  score: RescueScoreBreakdown;
  missingIngredients: MissingIngredientDetail[];
  usedIngredients: UsedIngredientDetail[];
  shortfalls: IngredientShortfall[];
  normalizedSignature: string;
}

interface ValidationFailResult {
  passed: false;
  reasonCodes: ValidationReasonCode[];
  missingIngredients: MissingIngredientDetail[];
  shortfalls: IngredientShortfall[];
  humanReadableExplanation: string[];
}

export type ValidationResult = ValidationPassResult | ValidationFailResult;

export interface ValidatedRecipeEntry {
  candidate: RecipeCandidate;
  validation: ValidationPassResult;
  source: 'ai' | 'fallback';
  rank?: {
    match: number;
    novelty: number;
    final: number;
  };
  isClosestToRequest?: boolean;
}

export interface RequestedDishIngredientStatus {
  ingredientName: string;
  canonicalId?: string;
  quantity: number;
  unit: string;
  status: 'have' | 'short' | 'missing' | 'other';
  pantryAvailable?: number;
  shortfall?: number;
}

export interface RequestedDishResult {
  status: 'ok' | 'blocked' | 'unavailable' | 'error';
  dishName?: string;
  recipe?: RecipeCandidate & {
    dietType?: DietPreference;
    allergens?: AllergenTag[];
  };
  ingredientStatus: RequestedDishIngredientStatus[];
  warnings: string[];
  blockReason?: string;
  errorMessage?: string;
  provider?: 'gemini' | 'groq';
}

export interface RequestAnalysis {
  kind: 'generic' | 'specific';
  requestedIngredientNames: string[];
  missing: {
    ingredientId: string;
    name: string;
    quantity?: number;
    unit: Unit;
  }[];
  conflicts: string[];
  feasible: boolean;
  message?: string;
}

export interface RejectedRecipeEntry {
  candidate: Partial<RecipeCandidate> & { name?: string };
  validation: ValidationFailResult;
  source: 'ai' | 'fallback';
  attempt: number;
}

export interface GenerateRecipesResponse {
  status: 'ok' | 'no_valid_recipes' | 'error';
  accepted: ValidatedRecipeEntry[];
  rejected: RejectedRecipeEntry[];
  usedFallback: boolean;
  aiAvailable: boolean;
  callsMade: number;
  errorCode?: string;
  errorMessage?: string;
  blockingSummary?: string[];
  requestAnalysis?: RequestAnalysis;
  requestedDish?: RequestedDishResult;
  lane?: 'all' | 'requested' | 'pantry';
  provider?: 'gemini' | 'groq';
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type StorageMode = 'local' | 'cloud';

export interface HistoryRecord {
  id: string;
  recipeName: string;
  nameTa?: string;
  generatedAt: string;
  status: 'accepted' | 'rejected';
  source: 'ai' | 'fallback';
  score?: number;
  candidate: Partial<RecipeCandidate> & { name?: string };
  validation: ValidationResult;
  pantrySnapshotCount: number;
}

export interface RecipeVideoAttachment {
  videoId: string;
  addedAt: string;
  source: 'pasted' | 'search_link' | 'search_result';
}

export interface SavedRecipeRecord {
  id: string;
  signature: string;
  savedAt: string;
  updatedAt: string;
  isFavourite: boolean;
  source: 'ai' | 'fallback';
  origin?: 'validated_pantry' | 'original_dish';
  candidate: RecipeCandidate;
  validation?: ValidationPassResult;
  video?: RecipeVideoAttachment;
  rating?: number;
  notes?: string;
  cookedCount?: number;
  lastCookedAt?: string;
}

export const ACTIVITY_TYPES = [
  'recipe_generated',
  'recipe_saved',
  'ingredient_added',
  'pantry_updated',
  'data_exported',
  'data_imported',
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface ActivityRecord {
  id: string;
  type: ActivityType;
  label: string;
  timestamp: string;
}

export type SyncStatus =
  | 'local_only'
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'sync_failed'
  | 'sign_in_required';

export interface ShoppingListItem {
  id: string;
  ingredientId?: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  purchased: boolean;
  addedAt: string;
}

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type MealSlotType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export interface PlannedMeal {
  id: string;
  day: DayOfWeek;
  slot: MealSlotType;
  recipeName: string;
  recipeSignature?: string;
  candidate?: RecipeCandidate;
  completed: boolean;
  addedAt: string;
}

export type UiLanguage = 'en' | 'ta' | 'hi' | 'te' | 'ml' | 'kn';

export interface UserBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  pantry: PantryItem[];
  preferences: CookingPreferences;
  savedRecipes: SavedRecipeRecord[];
  history: HistoryRecord[];
  shoppingList?: ShoppingListItem[];
  mealPlan?: PlannedMeal[];
  activityLog: ActivityRecord[];
  themeMode: ThemeMode;
  uiLanguage?: UiLanguage;
}
