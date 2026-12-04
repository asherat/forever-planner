import test from "node:test";
import assert from "node:assert/strict";
import { craftProducts, recipeProductIds } from "../tools/build-craft-products.ts";
import type { Recipe } from "../web/src/crafting-plan.ts";

function recipeOf(id: number, itemId: number | null): Recipe {
  return { id: id, profession: "Blacksmithing", itemId: itemId, quantity: 1, reagents: [] };
}

test("the products are the items recipes make, once each, without recipes that make none", function productsOfRecipes() {
  const recipes = [recipeOf(1, 2862), recipeOf(2, null), recipeOf(3, 2862), recipeOf(4, 3239)];
  assert.deepEqual(recipeProductIds(recipes), new Set(["2862", "3239"]));
});

test("each product keeps its sell price, quality, item level and whether it is a weapon or armor", function productFacts() {
  const items = [{ ID: "2844", ClassID: "2" }, { ID: "2852", ClassID: "4" }, { ID: "2862", ClassID: "7" }, { ID: "9999", ClassID: "2" }];
  const sparse = [
    { ID: "2844", SellPrice: "125", OverallQualityID: "1", ItemLevel: "9" },
    { ID: "2852", SellPrice: "48", OverallQualityID: "2", ItemLevel: "7" },
    { ID: "2862", SellPrice: "2", OverallQualityID: "1", ItemLevel: "5" },
    { ID: "9999", SellPrice: "500", OverallQualityID: "3", ItemLevel: "30" }
  ];
  assert.deepEqual(craftProducts(new Set(["2844", "2852", "2862"]), items, sparse), {
    2844: [125, 1, 9, "weapon"],
    2852: [48, 2, 7, "armor"],
    2862: [2, 1, 5, ""]
  });
});

test("a product missing from the item table has no kind, missing numbers count as 0, and one ItemSparse lacks is left out", function productGaps() {
  const sparse = [{ ID: "100", SellPrice: "", OverallQualityID: "x", ItemLevel: "12" }];
  assert.deepEqual(craftProducts(new Set(["100", "101"]), [], sparse), { 100: [0, 0, 12, ""] });
});
