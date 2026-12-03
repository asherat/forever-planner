import { latestBuild, wagoTable } from "./wago.ts";
import { publicData, writePublicData } from "./public-data.ts";

const WEAPON_CLASS = "2";
const ARMOR_CLASS = "4";

function recipeProductIds(): Set<string> {
  const ids = new Set<string>();
  for (const recipe of publicData("recipes.js", "FOREVER_RECIPES")) {
    if (recipe.itemId !== null) {
      ids.add(String(recipe.itemId));
    }
  }
  return ids;
}

function kindOf(itemClass: string | undefined): string {
  if (itemClass === WEAPON_CLASS) {
    return "weapon";
  }
  if (itemClass === ARMOR_CLASS) {
    return "armor";
  }
  return "";
}

async function main(): Promise<void> {
  const build = await latestBuild();
  const wanted = recipeProductIds();
  const classes = new Map<string, string>();
  for (const row of await wagoTable("Item", build)) {
    if (wanted.has(row.ID)) {
      classes.set(row.ID, row.ClassID);
    }
  }
  const products: Record<string, [number, number, number, string]> = {};
  for (const row of await wagoTable("ItemSparse", build)) {
    if (wanted.has(row.ID)) {
      products[row.ID] = [Number(row.SellPrice) || 0, Number(row.OverallQualityID) || 0, Number(row.ItemLevel) || 0, kindOf(classes.get(row.ID))];
    }
  }
  const missing = Array.from(wanted).filter(function isMissing(itemId) {
    return products[itemId] === undefined;
  });
  writePublicData("craft-products.js", { FOREVER_CRAFT_PRODUCTS: products });
  console.log("Build " + build + ": sell price, quality, item level and kind for " + Object.keys(products).length + " of " + wanted.size + " recipe products; missing: " + (missing.slice(0, 10).join(", ") || "none"));
}

main().catch(function report(error) {
  console.error(error);
  process.exit(1);
});
