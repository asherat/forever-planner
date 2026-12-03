import { latestBuild, wagoTable } from "./wago.ts";
import { publicData, writePublicData } from "./public-data.ts";

function craftingItemIds(): Set<string> {
  return new Set(Object.keys(publicData("crafting-items.js", "FOREVER_CRAFTING_ITEMS")));
}

async function main(): Promise<void> {
  const build = await latestBuild();
  const wanted = craftingItemIds();
  const sizes: Record<string, number> = {};
  for (const row of await wagoTable("ItemSparse", build)) {
    const stackable = Number(row.Stackable);
    if (wanted.has(row.ID) && stackable > 0) {
      sizes[row.ID] = stackable;
    }
  }
  const missing = Array.from(wanted).filter(function isMissing(itemId) {
    return sizes[itemId] === undefined;
  });
  writePublicData("stack-sizes.js", { FOREVER_STACK_SIZES: sizes });
  console.log("Build " + build + ": stack sizes for " + Object.keys(sizes).length + " of " + wanted.size + " crafting items; missing: " + (missing.slice(0, 10).join(", ") || "none"));
}

main().catch(function report(error) {
  console.error(error);
  process.exit(1);
});
