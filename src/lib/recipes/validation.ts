import type { Recipe } from "./types";

export function isRecipeArray(
  value: unknown,
  expectedCount: number,
  isPremium: boolean,
): value is Recipe[] {
  if (!Array.isArray(value) || value.length !== expectedCount) return false;

  return value.every((item) => {
    if (!item || typeof item !== "object") return false;
    const recipe = item as Record<string, unknown>;
    const validBaseRecipe =
      typeof recipe.name === "string" &&
      typeof recipe.description === "string" &&
      (recipe.emoji === undefined ||
        (typeof recipe.emoji === "string" && recipe.emoji.length <= 16)) &&
      (recipe.youtube_query === undefined ||
        (typeof recipe.youtube_query === "string" &&
          recipe.youtube_query.length <= 200)) &&
      typeof recipe.servings === "number" &&
      Number.isFinite(recipe.servings) &&
      recipe.servings > 0 &&
      typeof recipe.prepTimeMinutes === "number" &&
      Number.isFinite(recipe.prepTimeMinutes) &&
      recipe.prepTimeMinutes >= 0 &&
      typeof recipe.totalCalories === "number" &&
      Number.isFinite(recipe.totalCalories) &&
      recipe.totalCalories >= 0 &&
      Array.isArray(recipe.ingredients) &&
      recipe.ingredients.every(
        (ingredient) =>
          ingredient &&
          typeof ingredient === "object" &&
          typeof ingredient.name === "string" &&
          typeof ingredient.quantity === "string",
      ) &&
      Array.isArray(recipe.steps) &&
      recipe.steps.every((step) => typeof step === "string");

    if (!validBaseRecipe) return false;
    if (!isPremium) return recipe.macros === undefined;
    if (!recipe.macros || typeof recipe.macros !== "object") return false;

    const macros = recipe.macros as Record<string, unknown>;
    return (
      typeof macros.proteinGrams === "number" &&
      Number.isFinite(macros.proteinGrams) &&
      macros.proteinGrams >= 0 &&
      typeof macros.carbohydratesGrams === "number" &&
      Number.isFinite(macros.carbohydratesGrams) &&
      macros.carbohydratesGrams >= 0 &&
      typeof macros.fatGrams === "number" &&
      Number.isFinite(macros.fatGrams) &&
      macros.fatGrams >= 0
    );
  });
}
