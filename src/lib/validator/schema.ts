import { z } from 'zod';

const UnitSchema = z.enum(['piece', 'g', 'ml']);
const PrioritySchema = z.enum(['Today', 'Soon', 'Normal']);
const DietPreferenceSchema = z.enum(['vegetarian', 'egg', 'non_vegetarian']);
const AllergenTagSchema = z.enum([
  'peanut',
  'milk',
  'egg',
  'wheat',
  'soy',
  'tree_nut',
  'fish',
  'shellfish',
]);

export const PantryItemSchema = z.object({
  ingredientId: z.string().min(1).max(64),
  quantity: z.number().finite().positive().max(100000),
  unit: UnitSchema,
  priority: PrioritySchema,
  expiryDate: z.string().max(20).optional(),
  addedAt: z.string().max(40).optional(),
  isLow: z.boolean().optional(),
});

export const CookingPreferencesSchema = z.object({
  diet: DietPreferenceSchema,
  allergies: z.array(AllergenTagSchema).max(20),
  excludedIngredientIds: z.array(z.string().min(1).max(64)).max(50),
  maxCookingMinutes: z.number().int().min(5).max(240),
  availableBurners: z.number().int().min(1).max(4),
  assumeStaples: z.boolean(),
  availableEquipment: z.array(z.string().min(1).max(40)).max(20).optional(),
  mealCategory: z
    .enum(['breakfast', 'lunch', 'dinner', 'snacks', 'desserts'])
    .optional(),
  cuisine: z
    .enum(['general_indian', 'south_indian', 'tamil_home', 'north_indian'])
    .optional(),
  masalaBox: z.array(z.string().min(1).max(64)).max(30).optional(),
  uiLanguage: z.enum(['en', 'ta', 'hi', 'te', 'ml', 'kn']).optional(),
});

export const GenerateRequestSchema = z.object({
  pantry: z.array(PantryItemSchema).max(60),
  preferences: CookingPreferencesSchema,
  freeTextRequest: z.string().max(400).optional().default(''),
  uiLanguage: z.enum(['en', 'ta', 'hi', 'te', 'ml', 'kn']).optional().default('en'),
  recentRecipeNames: z.array(z.string().max(120)).max(15).optional().default([]),
  ratedRecipes: z
    .array(
      z.object({
        name: z.string().min(1).max(140),
        rating: z.number().int().min(1).max(5),
      })
    )
    .max(50)
    .optional()
    .default([]),
  lane: z.enum(['all', 'requested', 'pantry']).optional().default('all'),
});

const RecipeIngredientInputSchema = z.object({
  ingredientName: z.string().min(1).max(100),
  quantity: z.number().finite(),
  unit: z.string().min(1).max(20),
});

export const RecipeCandidateSchema = z.object({
  name: z.string().min(1).max(120),
  nameTa: z.string().max(120).optional(),
  description: z.string().min(1).max(400),
  servings: z.number().int(),
  cookingMinutes: z.number().finite().positive().max(360),
  maxConcurrentBurners: z.number().int().min(1).max(10),
  requiredEquipment: z.array(z.string().min(1).max(40)).min(1).max(15),
  ingredients: z.array(RecipeIngredientInputSchema).min(1).max(30),
  steps: z.array(z.string().min(1).max(500)).min(1).max(25),
});

export const GeminiRecipesPayloadSchema = z.object({
  recipes: z.array(RecipeCandidateSchema).min(1).max(5),
});
