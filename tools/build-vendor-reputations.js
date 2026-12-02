const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { ROOT, latestBuild, wagoTable } = require("./wago.js");

const ITEMS_FILE = path.join(ROOT, "web", "public", "data", "items.js");
const OUTPUT_FILE = path.join(ROOT, "web", "public", "data", "vendor-reputations.js");
const ANY_FACTION = "0";

function plannerItems() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(ITEMS_FILE, "utf8"), context);
  return context.window.FOREVER_ITEMS;
}

function standingsFromVendor(items, sparseRows) {
  const withoutRequirement = new Set();
  for (const item of items) {
    if (!item.reputationRequirement) {
      withoutRequirement.add(String(item.id));
    }
  }
  const standings = {};
  for (const row of sparseRows) {
    if (withoutRequirement.has(row.ID) && Number(row.MinReputation) > 0 && row.MinFactionID === ANY_FACTION) {
      standings[row.ID] = Number(row.MinReputation);
    }
  }
  return standings;
}

function reputationFactions(templateRows, factionRows) {
  const names = new Map();
  for (const row of factionRows) {
    if (Number(row.ReputationIndex) >= 0) {
      names.set(row.ID, row.Name_lang);
    }
  }
  const templates = {};
  for (const row of templateRows) {
    if (names.has(row.Faction)) {
      templates[row.ID] = [Number(row.Faction), names.get(row.Faction)];
    }
  }
  return templates;
}

function vendorReputations(items, sparseRows, templateRows, factionRows) {
  return { items: standingsFromVendor(items, sparseRows), templates: reputationFactions(templateRows, factionRows) };
}

async function main() {
  const build = await latestBuild();
  const reputations = vendorReputations(plannerItems(), await wagoTable("ItemSparse", build), await wagoTable("FactionTemplate", build), await wagoTable("Faction", build));
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_VENDOR_REPUTATIONS = " + JSON.stringify(reputations) + ";\n");
  console.log("Wrote the vendor's standing for " + Object.keys(reputations.items).length + " items and " + Object.keys(reputations.templates).length + " vendor factions to " + path.relative(ROOT, OUTPUT_FILE));
}

if (require.main === module) {
  main().catch(function reportFailure(error) {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { vendorReputations };
