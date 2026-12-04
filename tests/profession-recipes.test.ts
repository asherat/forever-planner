import test from "node:test";
import assert from "node:assert/strict";
import "./helpers/globals.ts";
import { recipeById } from "../web/src/profession-recipes.ts";
import type { Recipe } from "../web/src/crafting-plan.ts";

function recipe(id: number, profession: string): Recipe {
  return { id: id, profession: profession, itemId: id * 10, quantity: 1, reagents: [] };
}

test("finds a recipe by its ID within its profession, only when it has levels", function findsARecipeById() {
  window.FOREVER_RECIPES = [recipe(1, "Tailoring"), recipe(2, "Tailoring"), recipe(3, "Alchemy")];
  window.FOREVER_RECIPE_LEVELS = { 1: [1, 30, 45, 60], 3: [1, 20, 30, 40] };
  assert.equal(recipeById("Tailoring", 1)?.id, 1);
  assert.equal(recipeById("Tailoring", 2), null);
  assert.equal(recipeById("Tailoring", 3), null);
  assert.equal(recipeById("Alchemy", 3)?.id, 3);
  assert.equal(recipeById("Alchemy", 4), null);
});

test("finding a recipe by ID follows new recipes and new levels", function followsNewRecipes() {
  window.FOREVER_RECIPES = [recipe(1, "Tailoring")];
  window.FOREVER_RECIPE_LEVELS = { 1: [1, 30, 45, 60] };
  assert.equal(recipeById("Tailoring", 1)?.profession, "Tailoring");
  window.FOREVER_RECIPES = [recipe(1, "Alchemy")];
  assert.equal(recipeById("Tailoring", 1), null);
  assert.equal(recipeById("Alchemy", 1)?.profession, "Alchemy");
  window.FOREVER_RECIPE_LEVELS = {};
  assert.equal(recipeById("Alchemy", 1), null);
});
