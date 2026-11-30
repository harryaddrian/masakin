export const PENDING_RECIPE_REQUEST_KEY = "masakin:pending-recipe-request";
export const FREE_RESULTS_KEY = "masakin:free-results";
export const GENERATION_ERROR_KEY = "masakin:generation-error";
export const GENERATION_ERROR_EVENT = "masakin:generation-error";

export type RecipeGenerationRequest = {
  ingredients: string[];
  equipment: string;
  dietaryRestrictions: string[];
  cuisine: string;
};
