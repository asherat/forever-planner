const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const DATA_DIRECTORY = path.join(ROOT, "web", "public", "data");
const OUTPUT_FILE = path.join(DATA_DIRECTORY, "item-scan.js");
const SAVED_VARIABLES_FILE = "ForeverPlannerScanner.lua";
const NO_REQUIREMENT = "none";
const NO_ANSWER = "unanswered";

function plannerData() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(DATA_DIRECTORY, "items.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(DATA_DIRECTORY, "reputations.js"), "utf8"), context);
  return context.window;
}

function accountFolders(wowFolder) {
  const candidates = [path.join(wowFolder, "WTF", "Account"), path.join(wowFolder, "_forever_", "WTF", "Account")];
  return candidates.filter(function exists(folder) {
    return fs.existsSync(folder);
  });
}

function newestSaveFile(wowFolder) {
  let newest = null;
  for (const accounts of accountFolders(wowFolder)) {
    for (const account of fs.readdirSync(accounts)) {
      const file = path.join(accounts, account, "SavedVariables", SAVED_VARIABLES_FILE);
      if (fs.existsSync(file) && (newest === null || fs.statSync(file).mtimeMs > fs.statSync(newest).mtimeMs)) {
        newest = file;
      }
    }
  }
  return newest;
}

async function scanResults(file) {
  const { parseLuaValue } = await import("../web/src/lua.ts");
  const text = fs.readFileSync(file, "utf8");
  const saved = parseLuaValue(text.slice(text.indexOf("=") + 1));
  if (!saved || !saved.items || !saved.items.results) {
    throw new Error("The scanner's save has no item scan yet. Run /fpscan in game, then /reload.");
  }
  return saved.items;
}

function itemName(itemsById, itemId) {
  const item = itemsById.get(Number(itemId));
  if (item === undefined) {
    return "item " + itemId;
  }
  return item.name;
}

function requirementText(factionName, tier) {
  const tierNames = ["Hated", "Hostile", "Unfriendly", "Neutral", "Friendly", "Honored", "Revered", "Exalted"];
  return factionName + " " + tierNames[tier];
}

function factionNames(reputations) {
  const names = new Map();
  for (const name of Object.keys(reputations)) {
    names.set(reputations[name].id, name);
  }
  return names;
}

function factionIdOf(reputations, factionName) {
  if (reputations[factionName] === undefined) {
    return null;
  }
  return reputations[factionName].id;
}

function reputationDifferences(scan, data) {
  const itemsById = new Map(data.FOREVER_ITEMS.map(function byId(item) {
    return [item.id, item];
  }));
  const namesById = factionNames(data.FOREVER_REPUTATIONS);
  const lines = [];
  let found = 0;
  for (const itemId of Object.keys(scan.results)) {
    const result = scan.results[itemId];
    const known = (itemsById.get(Number(itemId)) || {}).reputationRequirement;
    if (result === NO_ANSWER) {
      continue;
    }
    if (result === NO_REQUIREMENT) {
      if (known) {
        lines.push("  " + itemName(itemsById, itemId) + " (" + itemId + "): the data says " + requirementText(namesById.get(known.factionId), known.tier) + ", the game shows none");
      }
      continue;
    }
    found += 1;
    const scanned = { factionId: factionIdOf(data.FOREVER_REPUTATIONS, result.faction), tier: result.standing - 1 };
    if (!known) {
      lines.push("  " + itemName(itemsById, itemId) + " (" + itemId + "): the game says " + result.faction + " " + result.label + ", the data has none");
    } else if (known.factionId !== scanned.factionId || known.tier !== scanned.tier) {
      lines.push("  " + itemName(itemsById, itemId) + " (" + itemId + "): the data says " + requirementText(namesById.get(known.factionId), known.tier) + ", the game says " + result.faction + " " + result.label);
    }
  }
  return { found: found, lines: lines, itemsById: itemsById };
}

function notInGame(scan) {
  return Object.keys(scan.results).filter(function wasUnanswered(itemId) {
    return scan.results[itemId] === NO_ANSWER;
  }).map(Number).sort(function byNumber(first, second) {
    return first - second;
  });
}

function unscannedCount(scan, data) {
  return data.FOREVER_ITEMS.filter(function isUnscanned(item) {
    return item.fromSimulator === true && scan.results[item.id] === undefined;
  }).length;
}

function dateOf(seconds) {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

async function main() {
  const wowFolder = process.argv[2];
  if (!wowFolder) {
    throw new Error("Usage: node tools/check-item-scan.js \"<World of Warcraft or _forever_ folder>\"");
  }
  const file = newestSaveFile(wowFolder);
  if (file === null) {
    throw new Error("No " + SAVED_VARIABLES_FILE + " in that WoW folder. Run /fpscan in game, then /reload.");
  }
  const scan = await scanResults(file);
  const data = plannerData();
  const reputations = reputationDifferences(scan, data);
  const missing = notInGame(scan);
  console.log("Scan of " + scan.total + " items in game " + scan.gameVersion + "." + scan.gameBuild + " on " + dateOf(scan.scannedAt));
  console.log("Not in the game, left out of the planner: " + missing.length);
  for (const itemId of missing) {
    console.log("  " + itemName(reputations.itemsById, itemId) + " (" + itemId + ")");
  }
  if (reputations.lines.length === 0) {
    console.log("Reputation requirements: " + reputations.found + " found, all match the item data");
  } else {
    console.log("Reputation requirements that differ from the item data: " + reputations.lines.length);
    console.log(reputations.lines.join("\n"));
  }
  const unscanned = unscannedCount(scan, data);
  if (unscanned > 0) {
    console.log(unscanned + " items from wowsims weren't in this scan: run tools/build-scan-list.js and scan again");
  }
  const output = { gameVersion: scan.gameVersion, gameBuild: scan.gameBuild, scannedAt: dateOf(scan.scannedAt), notInGame: missing };
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_ITEM_SCAN = " + JSON.stringify(output) + ";\n");
  console.log("Wrote " + path.relative(ROOT, OUTPUT_FILE));
}

main().catch(function report(error) {
  console.error(error.message);
  process.exitCode = 1;
});
