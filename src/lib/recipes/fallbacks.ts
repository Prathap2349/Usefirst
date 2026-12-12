import { RecipeCandidate } from '@/lib/types';

export const CURATED_FALLBACK_RECIPES: RecipeCandidate[] = [
  {
    name: 'Simple Tomato Rice (Thakkali Sadam)',
    nameTa: 'தக்காளி சாதம்',
    description:
      'A comforting South Indian one-pot spiced tomato rice cooked with onions and basic tempering.',
    servings: 2,
    cookingMinutes: 20,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pressure_cooker'],
    ingredients: [
      { ingredientName: 'rice', quantity: 150, unit: 'g' },
      { ingredientName: 'tomato', quantity: 2, unit: 'piece' },
      { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      { ingredientName: 'oil', quantity: 15, unit: 'ml' },
      { ingredientName: 'salt', quantity: 4, unit: 'g' },
      { ingredientName: 'water', quantity: 300, unit: 'ml' },
    ],
    steps: [
      'Rinse the rice and soak for 10 minutes, then drain.',
      'Heat cooking oil in a pressure cooker on medium heat and saute sliced onions until translucent.',
      'Add chopped tomatoes and salt, cooking until soft and pulpy.',
      'Stir in the drained rice and water, then pressure cook for 2 whistles and let pressure release naturally.',
    ],
  },
  {
    name: 'Aloo Palak (Potato Spinach Stir-Fry)',
    nameTa: 'உருளைக்கிழங்கு பசலைக்கீரை பொரியல்',
    description:
      'Tender cubed potatoes tossed with wilted spinach and mild garlic tempering.',
    servings: 2,
    cookingMinutes: 20,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pan'],
    ingredients: [
      { ingredientName: 'spinach', quantity: 100, unit: 'g' },
      { ingredientName: 'potato', quantity: 2, unit: 'piece' },
      { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      { ingredientName: 'garlic', quantity: 3, unit: 'piece' },
      { ingredientName: 'oil', quantity: 15, unit: 'ml' },
      { ingredientName: 'salt', quantity: 4, unit: 'g' },
    ],
    steps: [
      'Wash and chop the spinach leaves; peel and dice the potatoes into small cubes.',
      'Heat cooking oil in a wide pan and saute crushed garlic and chopped onions for 2 minutes.',
      'Add diced potatoes and salt, cover, and cook on low-medium heat until potatoes are tender.',
      'Fold in the chopped spinach and cook uncovered for 3 minutes until wilted.',
    ],
  },
  {
    name: 'Quick Jeera Aloo',
    nameTa: 'சீரக உருளைக்கிழங்கு',
    description:
      'Crisp pan-roasted potatoes tempered with cumin seeds and turmeric.',
    servings: 2,
    cookingMinutes: 18,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pan'],
    ingredients: [
      { ingredientName: 'potato', quantity: 2, unit: 'piece' },
      { ingredientName: 'cumin_seeds', quantity: 4, unit: 'g' },
      { ingredientName: 'oil', quantity: 15, unit: 'ml' },
      { ingredientName: 'salt', quantity: 4, unit: 'g' },
    ],
    steps: [
      'Peel and cut potatoes into even 1-cm cubes.',
      'Heat cooking oil in a pan and let cumin seeds splutter.',
      'Add potatoes and salt, toss well, cover and cook on low heat for 12 minutes, stirring occasionally until golden.',
    ],
  },
  {
    name: 'Indian Masala Egg Bhurji',
    nameTa: 'முட்டை பொடிமாஸ்',
    description:
      'Street-style spiced scrambled eggs cooked with onions, tomatoes, and green chillies.',
    servings: 2,
    cookingMinutes: 12,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pan'],
    ingredients: [
      { ingredientName: 'egg', quantity: 3, unit: 'piece' },
      { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
      { ingredientName: 'green_chilli', quantity: 1, unit: 'piece' },
      { ingredientName: 'oil', quantity: 15, unit: 'ml' },
      { ingredientName: 'salt', quantity: 3, unit: 'g' },
    ],
    steps: [
      'Finely chop onion, tomato, and green chilli.',
      'Heat cooking oil in a pan and saute onions and green chilli until soft.',
      'Add chopped tomato and salt, cooking until softened.',
      'Crack in the eggs, stir continuously on medium-low heat until softly scrambled, and serve warm.',
    ],
  },
  {
    name: 'Homestyle Dal Tadka',
    nameTa: 'பருப்பு தாளிப்பு',
    description:
      'Comforting yellow toor dal simmered with tomatoes and tempered with garlic and onions.',
    servings: 2,
    cookingMinutes: 25,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pressure_cooker'],
    ingredients: [
      { ingredientName: 'toor_dal', quantity: 100, unit: 'g' },
      { ingredientName: 'tomato', quantity: 1, unit: 'piece' },
      { ingredientName: 'onion', quantity: 1, unit: 'piece' },
      { ingredientName: 'garlic', quantity: 3, unit: 'piece' },
      { ingredientName: 'oil', quantity: 15, unit: 'ml' },
      { ingredientName: 'salt', quantity: 4, unit: 'g' },
      { ingredientName: 'water', quantity: 350, unit: 'ml' },
    ],
    steps: [
      'Wash toor dal and pressure cook with water and chopped tomato for 3 whistles until soft.',
      'In a small pan, heat cooking oil and saute minced garlic and chopped onion until golden.',
      'Pour the tempering over the mashed dal, add salt, and simmer for 3 minutes.',
    ],
  },
  {
    name: 'Tempered Curd Rice (Thayir Sadam)',
    nameTa: 'தயிர் சாதம்',
    description:
      'Cooling South Indian yogurt rice finished with a crisp mustard seed and green chilli tempering.',
    servings: 2,
    cookingMinutes: 20,
    maxConcurrentBurners: 1,
    requiredEquipment: ['pot', 'pan'],
    ingredients: [
      { ingredientName: 'rice', quantity: 120, unit: 'g' },
      { ingredientName: 'curd', quantity: 150, unit: 'g' },
      { ingredientName: 'green_chilli', quantity: 1, unit: 'piece' },
      { ingredientName: 'oil', quantity: 10, unit: 'ml' },
      { ingredientName: 'salt', quantity: 3, unit: 'g' },
      { ingredientName: 'water', quantity: 300, unit: 'ml' },
    ],
    steps: [
      'Cook rice with water until soft and slightly mushy, then mash lightly and let cool.',
      'Fold in fresh curd and salt until creamy.',
      'Heat cooking oil in a small pan, saute chopped green chilli briefly, and pour over the curd rice.',
    ],
  },
];
