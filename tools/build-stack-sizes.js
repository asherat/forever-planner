const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { ROOT, latestBuild, wagoTable } = require("./wago.js");

const DATA_DIRECTORY = path.join(ROOT, "web", "public", "data");
const OUTPUT_FILE = path.join(DATA_DIRECTORY, "stack-sizes.js");

function craftingItemIds() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(DATA_DIRECTORY, "crafting-items.js"), "utf8"), context);
  return new Set(Object.keys(context.window.FOREVER_CRAFTING_ITEMS));
}

async function main() {
  const build = await latestBuild();
  const wanted = craftingItemIds();
  const sizes = {};
  for (const row of await wagoTable("ItemSparse", build)) {
    const stackable = Number(row.Stackable);
    if (wanted.has(row.ID) && stackable > 0) {
      sizes[row.ID] = stackable;
    }
  }
  const missing = Array.from(wanted).filter(function isMissing(itemId) {
    return sizes[itemId] === undefined;
  });
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_STACK_SIZES = " + JSON.stringify(sizes) + ";\n");
  console.log("Build " + build + ": stack sizes for " + Object.keys(sizes).length + " of " + wanted.size + " crafting items; missing: " + (missing.slice(0, 10).join(", ") || "none"));
}

main().catch(function report(error) {
  console.error(error);
  process.exit(1);
});
