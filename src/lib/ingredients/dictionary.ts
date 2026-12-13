import { UiLanguage } from '@/lib/i18n';
import {
  getLocalizedIngredientName as getLocalizedIngredientNameBase,
  MULTILINGUAL_INGREDIENTS,
} from '@/lib/ingredients/multilingual';
import { AllergenTag, CanonicalIngredient } from '@/lib/types';

export const SUPPORTED_UNITS = ['piece', 'g', 'ml'] as const;

export const SUPPORTED_EQUIPMENT = [
  'pan',
  'kadai',
  'tawa',
  'pot',
  'pressure_cooker',
  'steamer',
  'mixer',
  'bowl',
] as const;

export const ALLERGEN_LABELS: Record<AllergenTag, string> = {
  peanut: 'Peanut',
  milk: 'Milk / Dairy',
  egg: 'Egg',
  wheat: 'Wheat / Gluten',
  soy: 'Soy',
  tree_nut: 'Tree nuts',
  fish: 'Fish',
  shellfish: 'Shellfish',
};

export const CANONICAL_INGREDIENTS: CanonicalIngredient[] = [
  // Vegetables & countable items (piece)
  {
    id: 'tomato',
    name: 'Tomato',
    nameTa: 'தக்காளி',
    aliases: ['tomato', 'tomatoes', 'thakkali', 'தக்காளி'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'onion',
    name: 'Onion',
    nameTa: 'வெங்காயம்',
    aliases: ['onion', 'onions', 'red onion', 'vengayam', 'venkayam', 'வெங்காயம்'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'potato',
    name: 'Potato',
    nameTa: 'உருளைக்கிழங்கு',
    aliases: ['potato', 'potatoes', 'aloo', 'urulaikizhangu', 'urulai', 'உருளைக்கிழங்கு'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'garlic',
    name: 'Garlic',
    nameTa: 'பூண்டு',
    aliases: ['garlic', 'garlic clove', 'garlic cloves', 'poondu', 'பூண்டு'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'ginger',
    name: 'Ginger',
    nameTa: 'இஞ்சி',
    aliases: ['ginger', 'ginger piece', 'inji', 'இஞ்சி'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'green_chilli',
    name: 'Green chilli',
    nameTa: 'பச்சை மிளகாய்',
    aliases: [
      'green chilli',
      'green chillies',
      'green chili',
      'green chilies',
      'pachai milagai',
      'பச்சை மிளகாய்',
    ],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'carrot',
    name: 'Carrot',
    nameTa: 'கேரட்',
    aliases: ['carrot', 'carrots', 'கேரட்'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'capsicum',
    name: 'Capsicum',
    nameTa: 'குடைமிளகாய்',
    aliases: ['capsicum', 'bell pepper', 'green pepper', 'kudaimilagai', 'குடைமிளகாய்'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'brinjal',
    name: 'Brinjal',
    nameTa: 'கத்திரிக்காய்',
    aliases: ['brinjal', 'eggplant', 'aubergine', 'kathirikkai', 'கத்திரிக்காய்'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'lemon',
    name: 'Lemon',
    nameTa: 'எலுமிச்சை',
    aliases: ['lemon', 'lime', 'elumichai', 'எலுமிச்சை'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'egg',
    name: 'Egg',
    nameTa: 'முட்டை',
    aliases: ['egg', 'eggs', 'muttai', 'முட்டை'],
    defaultUnit: 'piece',
    category: 'dairy_protein',
    allergens: ['egg'],
    dietClassification: 'egg',
    isStaple: false,
  },
  {
    id: 'bread',
    name: 'Bread slice',
    nameTa: 'பிரெட்',
    aliases: ['bread', 'bread slice', 'bread slices', 'பிரெட்'],
    defaultUnit: 'piece',
    category: 'grain_lentil',
    allergens: ['wheat'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },

  // Leafy greens & weighed vegetables (g)
  {
    id: 'spinach',
    name: 'Spinach',
    nameTa: 'பசலைக்கீரை',
    aliases: ['spinach', 'palak', 'pasalai keerai', 'pasalaikeerai', 'பசலைக்கீரை'],
    defaultUnit: 'g',
    category: 'leafy_herb',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'fenugreek_leaves',
    name: 'Fenugreek leaves',
    nameTa: 'வெந்தயக்கீரை',
    aliases: ['fenugreek leaves', 'methi', 'vendhaya keerai', 'வெந்தயக்கீரை'],
    defaultUnit: 'g',
    category: 'leafy_herb',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'coriander_leaves',
    name: 'Coriander leaves',
    nameTa: 'கொத்தமல்லி',
    aliases: ['coriander leaves', 'cilantro', 'dhania leaves', 'kothamalli', 'கொத்தமல்லி'],
    defaultUnit: 'g',
    category: 'leafy_herb',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'curry_leaves',
    name: 'Curry leaves',
    nameTa: 'கறிவேப்பிலை',
    aliases: ['curry leaves', 'karuveppilai', 'kadi patta', 'கறிவேப்பிலை'],
    defaultUnit: 'g',
    category: 'leafy_herb',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'beans',
    name: 'Beans',
    nameTa: 'பீன்ஸ்',
    aliases: ['beans', 'green beans', 'french beans', 'பீன்ஸ்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'okra',
    name: 'Okra',
    nameTa: 'வெண்டைக்காய்',
    aliases: ['okra', 'ladies finger', 'lady finger', 'bhindi', 'vendakkai', 'வெண்டைக்காய்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'cauliflower',
    name: 'Cauliflower',
    nameTa: 'காலிஃபிளவர்',
    aliases: ['cauliflower', 'gobi', 'காலிஃபிளவர்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'cabbage',
    name: 'Cabbage',
    nameTa: 'முட்டைக்கோஸ்',
    aliases: ['cabbage', 'patta gobi', 'muttaikose', 'முட்டைக்கோஸ்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'green_peas',
    name: 'Green peas',
    nameTa: 'பச்சை பட்டாணி',
    aliases: ['green peas', 'peas', 'matar', 'pachai pattani', 'பச்சை பட்டாணி'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'mushroom',
    name: 'Mushroom',
    nameTa: 'காளான்',
    aliases: ['mushroom', 'mushrooms', 'kaalan', 'காளான்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'coconut',
    name: 'Grated coconut',
    nameTa: 'தேங்காய்',
    aliases: ['coconut', 'grated coconut', 'thengai', 'தேங்காய்'],
    defaultUnit: 'g',
    category: 'nut_seed',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },

  // Grains, lentils & flours (g)
  {
    id: 'rice',
    name: 'Rice',
    nameTa: 'அரிசி',
    aliases: ['rice', 'raw rice', 'basmati rice', 'sona masoori', 'arisi', 'அரிசி'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'toor_dal',
    name: 'Toor dal',
    nameTa: 'துவரம் பருப்பு',
    aliases: ['toor dal', 'tuvar dal', 'arhar dal', 'thuvaram paruppu', 'துவரம் பருப்பு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'moong_dal',
    name: 'Moong dal',
    nameTa: 'பாசிப்பருப்பு',
    aliases: ['moong dal', 'mung dal', 'pasi paruppu', 'பாசிப்பருப்பு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'chana_dal',
    name: 'Chana dal',
    nameTa: 'கடலைப்பருப்பு',
    aliases: ['chana dal', 'bengal gram', 'kadalai paruppu', 'கடலைப்பருப்பு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'urad_dal',
    name: 'Urad dal',
    nameTa: 'உளுத்தம் பருப்பு',
    aliases: ['urad dal', 'black gram', 'ulutham paruppu', 'உளுத்தம் பருப்பு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'wheat_flour',
    name: 'Wheat flour',
    nameTa: 'கோதுமை மாவு',
    aliases: ['wheat flour', 'atta', 'whole wheat flour', 'godhumai maavu', 'கோதுமை மாவு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: ['wheat'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'besan',
    name: 'Besan (gram flour)',
    nameTa: 'கடலை மாவு',
    aliases: ['besan', 'gram flour', 'chickpea flour', 'kadalai maavu', 'கடலை மாவு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'semolina',
    name: 'Semolina (rava)',
    nameTa: 'ரவை',
    aliases: ['semolina', 'rava', 'sooji', 'suji', 'ravai', 'ரவை'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: ['wheat'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'poha',
    name: 'Flattened rice (poha)',
    nameTa: 'அவல்',
    aliases: ['poha', 'flattened rice', 'beaten rice', 'aval', 'அவல்'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },

  // Dairy & proteins
  {
    id: 'paneer',
    name: 'Paneer',
    nameTa: 'பனீர்',
    aliases: ['paneer', 'cottage cheese', 'பனீர்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'tofu',
    name: 'Tofu',
    nameTa: 'டோஃபு',
    aliases: ['tofu', 'soy paneer', 'டோஃபு'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['soy'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'curd',
    name: 'Curd (yogurt)',
    nameTa: 'தயிர்',
    aliases: ['curd', 'yogurt', 'yoghurt', 'dahi', 'thayir', 'தயிர்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'milk',
    name: 'Milk',
    nameTa: 'பால்',
    aliases: ['milk', 'paal', 'பால்'],
    defaultUnit: 'ml',
    category: 'dairy_protein',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'butter',
    name: 'Butter',
    nameTa: 'வெண்ணெய்',
    aliases: ['butter', 'vennai', 'வெண்ணெய்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'ghee',
    name: 'Ghee',
    nameTa: 'நெய்',
    aliases: ['ghee', 'clarified butter', 'nei', 'நெய்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'chicken',
    name: 'Chicken',
    nameTa: 'சிக்கன்',
    aliases: ['chicken', 'chicken breast', 'chicken thigh', 'kozhi', 'சிக்கன்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: [],
    dietClassification: 'non_vegetarian',
    isStaple: false,
  },
  {
    id: 'fish',
    name: 'Fish',
    nameTa: 'மீன்',
    aliases: ['fish', 'fish fillet', 'meen', 'மீன்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['fish'],
    dietClassification: 'non_vegetarian',
    isStaple: false,
  },
  {
    id: 'prawns',
    name: 'Prawns',
    nameTa: 'இறால்',
    aliases: ['prawns', 'prawn', 'shrimp', 'eral', 'இறால்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['shellfish'],
    dietClassification: 'non_vegetarian',
    isStaple: false,
  },

  // Nuts & seeds (g)
  {
    id: 'peanut',
    name: 'Peanut',
    nameTa: 'வேர்க்கடலை',
    aliases: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'verkadalai', 'வேர்க்கடலை'],
    defaultUnit: 'g',
    category: 'nut_seed',
    allergens: ['peanut'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'peanut_butter',
    name: 'Peanut butter',
    nameTa: 'வேர்க்கடலை வெண்ணெய்',
    aliases: ['peanut butter', 'verkadalai vennai', 'வேர்க்கடலை வெண்ணெய்'],
    defaultUnit: 'g',
    category: 'nut_seed',
    allergens: ['peanut'],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 200,
  },
  {
    id: 'cashew',
    name: 'Cashew',
    nameTa: 'முந்திரி',
    aliases: ['cashew', 'cashews', 'cashew nuts', 'mundhiri', 'முந்திரி'],
    defaultUnit: 'g',
    category: 'nut_seed',
    allergens: ['tree_nut'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'mustard_seeds',
    name: 'Mustard seeds',
    nameTa: 'கடுகு',
    aliases: ['mustard seeds', 'mustard seed', 'kadugu', 'rai', 'கடுகு'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'cumin_seeds',
    name: 'Cumin seeds',
    nameTa: 'சீரகம்',
    aliases: ['cumin seeds', 'cumin', 'jeera', 'seeragam', 'சீரகம்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },

  // Spices & condiments (g)
  {
    id: 'turmeric_powder',
    name: 'Turmeric powder',
    nameTa: 'மஞ்சள் தூள்',
    aliases: ['turmeric', 'turmeric powder', 'haldi', 'manjal thool', 'மஞ்சள் தூள்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'chilli_powder',
    name: 'Red chilli powder',
    nameTa: 'மிளகாய் தூள்',
    aliases: ['chilli powder', 'red chilli powder', 'chili powder', 'lal mirch', 'milagai thool', 'மிளகாய் தூள்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'coriander_powder',
    name: 'Coriander powder',
    nameTa: 'மல்லி தூள்',
    aliases: ['coriander powder', 'dhania powder', 'malli thool', 'மல்லி தூள்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'garam_masala',
    name: 'Garam masala',
    nameTa: 'கரம் மசாலா',
    aliases: ['garam masala', 'கரம் மசாலா'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'sambar_powder',
    name: 'Sambar powder',
    nameTa: 'சாம்பார் பொடி',
    aliases: ['sambar powder', 'sambar podi', 'சாம்பார் பொடி'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'tamarind',
    name: 'Tamarind',
    nameTa: 'புளி',
    aliases: ['tamarind', 'puli', 'imli', 'புளி'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },

  // Oils & liquids (ml) & staples
  {
    id: 'oil',
    name: 'Cooking oil',
    nameTa: 'எண்ணெய்',
    aliases: ['oil', 'cooking oil', 'vegetable oil', 'sunflower oil', 'எண்ணெய்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: true,
    stapleAllowance: 30,
  },
  {
    id: 'peanut_oil',
    name: 'Peanut oil',
    nameTa: 'கடலை எண்ணெய்',
    aliases: ['peanut oil', 'groundnut oil', 'kadalai ennai', 'கடலை எண்ணெய்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: ['peanut'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'coconut_oil',
    name: 'Coconut oil',
    nameTa: 'தேங்காய் எண்ணெய்',
    aliases: ['coconut oil', 'thengai ennai', 'தேங்காய் எண்ணெய்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'soy_sauce',
    name: 'Soy sauce',
    nameTa: 'சோயா சாஸ்',
    aliases: ['soy sauce', 'soya sauce', 'சோயா சாஸ்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: ['soy', 'wheat'],
    dietClassification: 'vegetarian',
    isStaple: false,
  },
  {
    id: 'salt',
    name: 'Salt',
    nameTa: 'உப்பு',
    aliases: ['salt', 'uppu', 'உப்பு'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: true,
    stapleAllowance: 10,
  },
  {
    id: 'water',
    name: 'Water',
    nameTa: 'தண்ணீர்',
    aliases: ['water', 'thanneer', 'தண்ணீர்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: true,
    stapleAllowance: 500,
  },

  // Expanded Indian kitchen ingredients: meats, seafood, egg variants
  {
    id: 'mutton',
    name: 'Mutton',
    nameTa: 'ஆட்டுக்கறி',
    aliases: ['mutton', 'goat meat', 'aattukkari', 'ஆட்டுக்கறி'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: [],
    dietClassification: 'non_vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 500,
  },
  {
    id: 'lamb',
    name: 'Lamb',
    nameTa: 'செம்மறி ஆட்டுக்கறி',
    aliases: ['lamb', 'lamb meat', 'செம்மறி ஆட்டுக்கறி'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: [],
    dietClassification: 'non_vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 500,
  },
  {
    id: 'beef',
    name: 'Beef',
    nameTa: 'மாட்டுக்கறி',
    aliases: ['beef', 'mattukkari', 'மாட்டுக்கறி'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: [],
    dietClassification: 'non_vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 500,
  },
  {
    id: 'duck_egg',
    name: 'Duck egg',
    nameTa: 'வாத்து முட்டை',
    aliases: ['duck egg', 'duck eggs', 'vaathu muttai', 'வாத்து முட்டை'],
    defaultUnit: 'piece',
    category: 'dairy_protein',
    allergens: ['egg'],
    dietClassification: 'egg',
    isStaple: false,
    defaultPurchaseQuantity: 4,
  },
  {
    id: 'quail_egg',
    name: 'Quail egg',
    nameTa: 'காடை முட்டை',
    aliases: ['quail egg', 'quail eggs', 'kaadai muttai', 'காடை முட்டை'],
    defaultUnit: 'piece',
    category: 'dairy_protein',
    allergens: ['egg'],
    dietClassification: 'egg',
    isStaple: false,
    defaultPurchaseQuantity: 6,
  },
  {
    id: 'crab',
    name: 'Crab',
    nameTa: 'நண்டு',
    aliases: ['crab', 'crabs', 'nandu', 'நண்டு'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['shellfish'],
    dietClassification: 'non_vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 500,
  },
  {
    id: 'squid',
    name: 'Squid',
    nameTa: 'கணவாய்',
    aliases: ['squid', 'calamari', 'kanavaai', 'கணவாய்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['shellfish'],
    dietClassification: 'non_vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 300,
  },

  // Expanded vegetables & herbs
  {
    id: 'shallots',
    name: 'Shallots (small onion)',
    nameTa: 'சின்ன வெங்காயம்',
    aliases: ['shallots', 'shallot', 'small onion', 'sambar onion', 'chinna vengayam', 'சின்ன வெங்காயம்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 200,
  },
  {
    id: 'drumstick',
    name: 'Drumstick',
    nameTa: 'முருங்கைக்காய்',
    aliases: ['drumstick', 'drumsticks', 'moringa pod', 'murungaikkai', 'முருங்கைக்காய்'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 2,
  },
  {
    id: 'bottle_gourd',
    name: 'Bottle gourd',
    nameTa: 'சுரைக்காய்',
    aliases: ['bottle gourd', 'lauki', 'sorakkai', 'suraikkai', 'சுரைக்காய்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 300,
  },
  {
    id: 'ridge_gourd',
    name: 'Ridge gourd',
    nameTa: 'பீர்க்கங்காய்',
    aliases: ['ridge gourd', 'turai', 'peerkangai', 'பீர்க்கங்காய்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 300,
  },
  {
    id: 'ash_gourd',
    name: 'Ash gourd',
    nameTa: 'வெள்ளை பூசணி',
    aliases: ['ash gourd', 'winter melon', 'vellai poosani', 'வெள்ளை பூசணி'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 300,
  },
  {
    id: 'bitter_gourd',
    name: 'Bitter gourd',
    nameTa: 'பாகற்காய்',
    aliases: ['bitter gourd', 'karela', 'pavakkai', 'pagarkai', 'பாகற்காய்'],
    defaultUnit: 'g',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 250,
  },
  {
    id: 'beetroot',
    name: 'Beetroot',
    nameTa: 'பீட்ரூட்',
    aliases: ['beetroot', 'beet', 'பீட்ரூட்'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 2,
  },
  {
    id: 'radish',
    name: 'Radish',
    nameTa: 'முள்ளங்கி',
    aliases: ['radish', 'mooli', 'mullangi', 'முள்ளங்கி'],
    defaultUnit: 'piece',
    category: 'vegetable',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 2,
  },
  {
    id: 'mint_leaves',
    name: 'Mint leaves',
    nameTa: 'புதினா',
    aliases: ['mint', 'mint leaves', 'pudina', 'புதினா'],
    defaultUnit: 'g',
    category: 'leafy_herb',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 50,
  },

  // Expanded dals, grains & dairy
  {
    id: 'masoor_dal',
    name: 'Masoor dal',
    nameTa: 'மைசூர் பருப்பு',
    aliases: ['masoor dal', 'red lentils', 'mysore paruppu', 'மைசூர் பருப்பு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 250,
  },
  {
    id: 'idli_rice',
    name: 'Idli rice',
    nameTa: 'இட்லி அரிசி',
    aliases: ['idli rice', 'parboiled rice', 'puzhungal arisi', 'இட்லி அரிசி'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 500,
  },
  {
    id: 'rice_flour',
    name: 'Rice flour',
    nameTa: 'அரிசி மாவு',
    aliases: ['rice flour', 'arisi maavu', 'அரிசி மாவு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 250,
  },
  {
    id: 'ragi_flour',
    name: 'Ragi flour',
    nameTa: 'கேழ்வரகு மாவு',
    aliases: ['ragi flour', 'finger millet flour', 'kezhvaragu maavu', 'கேழ்வரகு மாவு'],
    defaultUnit: 'g',
    category: 'grain_lentil',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 250,
  },
  {
    id: 'cream',
    name: 'Fresh cream',
    nameTa: 'பிரெஷ் கிரீம்',
    aliases: ['fresh cream', 'heavy cream', 'malai', 'பிரெஷ் கிரீம்'],
    defaultUnit: 'ml',
    category: 'dairy_protein',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 100,
  },
  {
    id: 'cheese',
    name: 'Cheese',
    nameTa: 'சீஸ்',
    aliases: ['cheese', 'cheddar', 'mozzarella', 'சீஸ்'],
    defaultUnit: 'g',
    category: 'dairy_protein',
    allergens: ['milk'],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 100,
  },
  {
    id: 'coconut_milk',
    name: 'Coconut milk',
    nameTa: 'தேங்காய் பால்',
    aliases: ['coconut milk', 'thengai paal', 'தேங்காய் பால்'],
    defaultUnit: 'ml',
    category: 'oil_liquid',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 200,
  },

  // Expanded spices
  {
    id: 'black_pepper',
    name: 'Black pepper',
    nameTa: 'மிளகு',
    aliases: ['black pepper', 'peppercorns', 'pepper powder', 'milagu', 'மிளகு'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 50,
  },
  {
    id: 'fennel_seeds',
    name: 'Fennel seeds',
    nameTa: 'சோம்பு',
    aliases: ['fennel seeds', 'fennel', 'saunf', 'sombu', 'சோம்பு'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 50,
  },
  {
    id: 'coriander_seeds',
    name: 'Coriander seeds',
    nameTa: 'மல்லி விதை',
    aliases: ['coriander seeds', 'dhania seeds', 'malli vidhai', 'மல்லி விதை'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 50,
  },
  {
    id: 'fenugreek_seeds',
    name: 'Fenugreek seeds',
    nameTa: 'வெந்தயம்',
    aliases: ['fenugreek seeds', 'methi seeds', 'vendhayam', 'வெந்தயம்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 50,
  },
  {
    id: 'cinnamon',
    name: 'Cinnamon',
    nameTa: 'பட்டை',
    aliases: ['cinnamon', 'cinnamon stick', 'pattai', 'dalchini', 'பட்டை'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 25,
  },
  {
    id: 'cloves',
    name: 'Cloves',
    nameTa: 'கிராம்பு',
    aliases: ['cloves', 'clove', 'krambu', 'laung', 'கிராம்பு'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 25,
  },
  {
    id: 'cardamom',
    name: 'Cardamom',
    nameTa: 'ஏலக்காய்',
    aliases: ['cardamom', 'green cardamom', 'elakkai', 'elaichi', 'ஏலக்காய்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 25,
  },
  {
    id: 'bay_leaf',
    name: 'Bay leaf',
    nameTa: 'பிரியாணி இலை',
    aliases: ['bay leaf', 'bay leaves', 'tej patta', 'biryani ilai', 'பிரியாணி இலை'],
    defaultUnit: 'piece',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 4,
  },
  {
    id: 'asafoetida',
    name: 'Asafoetida (hing)',
    nameTa: 'பெருங்காயம்',
    aliases: ['asafoetida', 'hing', 'perungayam', 'பெருங்காயம்'],
    defaultUnit: 'g',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 25,
  },
  {
    id: 'dry_red_chilli',
    name: 'Dry red chilli',
    nameTa: 'காய்ந்த மிளகாய்',
    aliases: ['dry red chilli', 'dried red chilli', 'red chilli whole', 'kaindha milagai', 'காய்ந்த மிளகாய்'],
    defaultUnit: 'piece',
    category: 'spice_condiment',
    allergens: [],
    dietClassification: 'vegetarian',
    isStaple: false,
    defaultPurchaseQuantity: 10,
  },
];

export const AMBIGUOUS_ALIASES: Record<
  string,
  { reason: string; candidateIds: string[] }
> = {
  keerai: {
    reason: 'Generic term "keerai" can refer to different leafy greens.',
    candidateIds: ['spinach', 'fenugreek_leaves', 'coriander_leaves'],
  },
  கீரை: {
    reason: 'பொதுவான "கீரை" என்ற சொல் பல கீரைகளைக் குறிக்கலாம்.',
    candidateIds: ['spinach', 'fenugreek_leaves', 'coriander_leaves'],
  },
  dal: {
    reason: 'Generic term "dal" can refer to multiple lentils.',
    candidateIds: ['toor_dal', 'moong_dal', 'chana_dal', 'urad_dal'],
  },
  paruppu: {
    reason: 'Generic term "paruppu" can refer to multiple lentils.',
    candidateIds: ['toor_dal', 'moong_dal', 'chana_dal', 'urad_dal'],
  },
  பருப்பு: {
    reason: '"பருப்பு" என்பது பல பருப்பு வகைகளைக் குறிக்கலாம்.',
    candidateIds: ['toor_dal', 'moong_dal', 'chana_dal', 'urad_dal'],
  },
  chilli: {
    reason: 'Could mean fresh green chilli or red chilli powder.',
    candidateIds: ['green_chilli', 'chilli_powder'],
  },
  milagai: {
    reason: 'Could mean fresh green chilli or red chilli powder.',
    candidateIds: ['green_chilli', 'chilli_powder'],
  },
};

export const INGREDIENT_BY_ID: Map<string, CanonicalIngredient> = new Map(
  CANONICAL_INGREDIENTS.map((item) => [item.id, item])
);

const DEFAULT_PURCHASE_BY_CATEGORY: Record<
  CanonicalIngredient['category'],
  { piece: number; g: number; ml: number }
> = {
  vegetable: { piece: 3, g: 250, ml: 200 },
  leafy_herb: { piece: 1, g: 100, ml: 100 },
  grain_lentil: { piece: 4, g: 250, ml: 250 },
  dairy_protein: { piece: 4, g: 200, ml: 250 },
  spice_condiment: { piece: 5, g: 50, ml: 50 },
  nut_seed: { piece: 2, g: 100, ml: 100 },
  oil_liquid: { piece: 1, g: 100, ml: 200 },
};

/**
 * Returns a sensible purchase quantity (per ~2 servings, in the ingredient's defaultUnit)
 * so Shopping List items never default to 1 g.
 */
export function getDefaultPurchaseQuantity(ingredientId: string): number {
  const ing = INGREDIENT_BY_ID.get(ingredientId);
  if (!ing) return 1;
  if (ing.defaultPurchaseQuantity && ing.defaultPurchaseQuantity > 0) {
    return ing.defaultPurchaseQuantity;
  }
  return DEFAULT_PURCHASE_BY_CATEGORY[ing.category][ing.defaultUnit];
}

const ALIAS_TO_ID: Map<string, string> = new Map();
for (const item of CANONICAL_INGREDIENTS) {
  ALIAS_TO_ID.set(item.id.toLowerCase(), item.id);
  ALIAS_TO_ID.set(item.name.toLowerCase(), item.id);
  ALIAS_TO_ID.set(item.nameTa.toLowerCase(), item.id);
  for (const alias of item.aliases) {
    ALIAS_TO_ID.set(alias.toLowerCase().trim(), item.id);
  }
  const multi = MULTILINGUAL_INGREDIENTS[item.id];
  if (multi) {
    ALIAS_TO_ID.set(multi.hi.toLowerCase().trim(), item.id);
    ALIAS_TO_ID.set(multi.te.toLowerCase().trim(), item.id);
    ALIAS_TO_ID.set(multi.ml.toLowerCase().trim(), item.id);
    ALIAS_TO_ID.set(multi.kn.toLowerCase().trim(), item.id);
    for (const alias of multi.aliases) {
      ALIAS_TO_ID.set(alias.toLowerCase().trim(), item.id);
    }
  }
}

export function getLocalizedIngredientName(
  ingredient: Pick<CanonicalIngredient, 'id' | 'name' | 'nameTa'> | string,
  lang: UiLanguage
): string {
  return getLocalizedIngredientNameBase(ingredient, lang, INGREDIENT_BY_ID);
}

/**
 * Human-readable label for an ingredient id that is NOT in the canonical
 * dictionary, for example a custom item added from a photo scan and stored as
 * `kashmiri_chilli`. Canonical ids must never be passed through this; use
 * getLocalizedIngredientName for those.
 */
export function formatUnknownIngredientName(id: string): string {
  const cleaned = id.replace(/[_-]+/g, ' ').trim();
  if (!cleaned) return id;
  return cleaned
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function normalizeTextKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export type AliasResolution =
  | { status: 'matched'; ingredient: CanonicalIngredient }
  | { status: 'ambiguous'; reason: string; candidates: CanonicalIngredient[] }
  | { status: 'unknown' };

export function resolveIngredientAlias(rawName: string): AliasResolution {
  const key = normalizeTextKey(rawName);
  if (!key) {
    return { status: 'unknown' };
  }

  const ambiguous = AMBIGUOUS_ALIASES[key];
  if (ambiguous) {
    const candidates = ambiguous.candidateIds
      .map((id) => INGREDIENT_BY_ID.get(id))
      .filter((item): item is CanonicalIngredient => Boolean(item));
    return { status: 'ambiguous', reason: ambiguous.reason, candidates };
  }

  const matchedId = ALIAS_TO_ID.get(key);
  if (matchedId) {
    const ingredient = INGREDIENT_BY_ID.get(matchedId);
    if (ingredient) {
      return { status: 'matched', ingredient };
    }
  }

  return { status: 'unknown' };
}

export function searchIngredients(query: string): {
  matches: CanonicalIngredient[];
  ambiguous?: { reason: string; candidates: CanonicalIngredient[] };
} {
  const key = normalizeTextKey(query);
  if (!key) {
    return { matches: CANONICAL_INGREDIENTS.slice(0, 12) };
  }

  const ambiguous = AMBIGUOUS_ALIASES[key];
  if (ambiguous) {
    const candidates = ambiguous.candidateIds
      .map((id) => INGREDIENT_BY_ID.get(id))
      .filter((item): item is CanonicalIngredient => Boolean(item));
    return {
      matches: candidates,
      ambiguous: { reason: ambiguous.reason, candidates },
    };
  }

  const exact: CanonicalIngredient[] = [];
  const prefix: CanonicalIngredient[] = [];
  const substring: CanonicalIngredient[] = [];

  for (const item of CANONICAL_INGREDIENTS) {
    const multi = MULTILINGUAL_INGREDIENTS[item.id];
    const haystacks = [
      item.id.toLowerCase(),
      item.name.toLowerCase(),
      item.nameTa.toLowerCase(),
      ...item.aliases.map((a) => a.toLowerCase()),
      ...(multi
        ? [
            multi.hi.toLowerCase(),
            multi.te.toLowerCase(),
            multi.ml.toLowerCase(),
            multi.kn.toLowerCase(),
            ...multi.aliases.map((a) => a.toLowerCase()),
          ]
        : []),
    ];

    if (haystacks.some((h) => h === key)) {
      exact.push(item);
    } else if (haystacks.some((h) => h.startsWith(key))) {
      prefix.push(item);
    } else if (haystacks.some((h) => h.includes(key))) {
      substring.push(item);
    }
  }

  return { matches: [...exact, ...prefix, ...substring].slice(0, 10) };
}
