const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { ROOT, latestBuild, wagoTable } = require("./wago.js");

const DATA_DIRECTORY = path.join(ROOT, "web", "public", "data");
const OUTPUT_FILE = path.join(DATA_DIRECTORY, "craft-products.js");
const WEAPON_CLASS = "2";
const ARMOR_CLASS = "4";

function recipeProductIds() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(DATA_DIRECTORY, "recipes.js"), "utf8"), context);
  const ids = new Set();
  for (const recipe of context.window.FOREVER_RECIPES) {
    if (recipe.itemId !== null) {
      ids.add(String(recipe.itemId));
    }
  }
  return ids;
}

function kindOf(itemClass) {
  if (itemClass === WEAPON_CLASS) {
    return "weapon";
  }
  if (itemClass === ARMOR_CLASS) {
    return "armor";
  }
  return "";
}

async function main() {
  const build = await latestBuild();
  const wanted = recipeProductIds();
  const classes = new Map();
  for (const row of await wagoTable("Item", build)) {
    if (wanted.has(row.ID)) {
      classes.set(row.ID, row.ClassID);
    }
  }
  const products = {};
  for (const row of await wagoTable("ItemSparse", build)) {
    if (wanted.has(row.ID)) {
      products[row.ID] = [Number(row.SellPrice) || 0, Number(row.OverallQualityID) || 0, Number(row.ItemLevel) || 0, kindOf(classes.get(row.ID))];
    }
  }
  const missing = Array.from(wanted).filter(function isMissing(itemId) {
    return products[itemId] === undefined;
  });
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_CRAFT_PRODUCTS = " + JSON.stringify(products) + ";\n");
  console.log("Build " + build + ": sell price, quality, item level and kind for " + Object.keys(products).length + " of " + wanted.size + " recipe products; missing: " + (missing.slice(0, 10).join(", ") || "none"));
}

main().catch(function report(error) {
  console.error(error);
  process.exit(1);
});
