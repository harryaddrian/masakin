export type RecipeIngredient = {
  name: string;
  quantity: string;
};

export type Recipe = {
  name: string;
  description: string;
  emoji?: string;
  youtube_query?: string;
  servings: number;
  prepTimeMinutes: number;
  totalCalories: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  macros?: {
    proteinGrams: number;
    carbohydratesGrams: number;
    fatGrams: number;
  };
};

export type RecipeFilters = {
  equipment: string;
  dietaryRestrictions: string[];
  cuisine: string;
};
