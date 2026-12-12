export interface RecipeVisual {
  src: string | null;
  caption: string;
}

/**
 * Returns a local recipe photo ONLY when the recipe title is a confident match.
 * Otherwise returns `src: null` so the UI renders a neutral themed placeholder
 * rather than showing a misleading photo of a different dish.
 */
export function getRecipeVisual(recipeName: string): RecipeVisual {
  const title = recipeName.toLowerCase();

  if (
    title.includes('curd rice') ||
    title.includes('thayir sadam') ||
    title.includes('yogurt rice')
  ) {
    return {
      src: '/images/recipe-curd-rice.webp',
      caption: 'South Indian tempered curd rice (illustrative)',
    };
  }

  if (
    title.includes('egg bhurji') ||
    title.includes('masala egg') ||
    title.includes('scrambled egg') ||
    title.includes('muttai podimas')
  ) {
    return {
      src: '/images/recipe-egg-bhurji.webp',
      caption: 'Spiced Indian egg dish (illustrative)',
    };
  }

  if (
    title.includes('aloo palak') ||
    title.includes('palak') ||
    title.includes('spinach')
  ) {
    return {
      src: '/images/recipe-aloo-palak.webp',
      caption: 'Indian spinach & potato stir-fry (illustrative)',
    };
  }

  if (title.includes('dal tadka') || title.includes('toor dal')) {
    return {
      src: '/images/recipe-dal-tadka.webp',
      caption: 'Tempered Indian lentils (illustrative)',
    };
  }

  if (
    title.includes('tomato rice') ||
    title.includes('thakkali sadam') ||
    title.includes('tomato pulao')
  ) {
    return {
      src: '/images/recipe-tomato-rice.webp',
      caption: 'Spiced Indian tomato rice (illustrative)',
    };
  }

  return {
    src: null,
    caption: 'Illustrative placeholder',
  };
}

export function getRecipeImagePath(recipeName: string): string | null {
  return getRecipeVisual(recipeName).src;
}
