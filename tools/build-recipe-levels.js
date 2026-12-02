const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { chromium } = require("playwright-core");
const { ROOT, latestBuild, wait, wagoTable } = require("./wago.js");

const CACHE_DIRECTORY = path.join(ROOT, "data", "cache", "wowhead");
const RECIPES_FILE = path.join(ROOT, "web", "public", "data", "recipes.js");
const CRAFTING_ITEMS_FILE = path.join(ROOT, "web", "public", "data", "crafting-items.js");
const OUTPUT_FILE = path.join(ROOT, "web", "public", "data", "recipe-levels.js");
const TRAINING_FILE = path.join(ROOT, "web", "public", "data", "training-costs.js");
const WOWHEAD_SKILL_URL = "https://www.wowhead.com/forever/skill=";
const PAGE_SETTLE_MILLISECONDS = 6000;
const PAGE_PAUSE_MILLISECONDS = 4000;
const BROWSER_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";
const CACHE_DAYS = 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const MAXIMUM_MISMATCH_SHARE = 0.05;
const LEARNED_WITH_PROFESSION = "1";
const TRAINER_SOURCE = 6;
const PROFESSIONS = {
  Alchemy: 171,
  Blacksmithing: 164,
  Cooking: 185,
  Enchanting: 333,
  Engineering: 202,
  "First Aid": 129,
  Leatherworking: 165,
  Tailoring: 197
};

function cacheFile(skillId) {
  return path.join(CACHE_DIRECTORY, "skill-" + skillId + "-v3.json");
}

function isFresh(file) {
  return fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * DAY_IN_MILLISECONDS;
}

function readSkillPage() {
  const views = Object.values(window.g_listviews || {});
  const page = { recipes: null, ranks: [] };
  for (const view of views) {
    if (view.id === "recipes" && view.data) {
      page.recipes = view.data.map(function rowOf(row) {
        return { id: row.id, name: row.name, colors: row.colors, learnedAt: row.learnedat, trainingCost: row.trainingcost || 0, source: row.source || [] };
      });
    }
    if (view.id === "spells" && view.data) {
      page.ranks = view.data.filter(function isRank(row) {
        return typeof row.rank === "string";
      }).map(function rankOf(row) {
        return { rank: row.rank, learnedAt: row.learnedat, trainingCost: row.trainingcost || 0 };
      });
    }
  }
  return page;
}

async function professionRecipes(browser, name, skillId) {
  const file = cacheFile(skillId);
  if (isFresh(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  const page = await browser.newPage({ userAgent: BROWSER_USER_AGENT });
  await page.goto(WOWHEAD_SKILL_URL + skillId, { waitUntil: "domcontentloaded", timeout: 60000 });
  await wait(PAGE_SETTLE_MILLISECONDS);
  const skillPage = await page.evaluate(readSkillPage);
  await page.close();
  if (skillPage.recipes === null || skillPage.recipes.length === 0) {
    throw new Error("No recipe list on Wowhead's " + name + " page");
  }
  fs.mkdirSync(CACHE_DIRECTORY, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(skillPage));
  await wait(PAGE_PAUSE_MILLISECONDS);
  return skillPage;
}

function professionAbilities(abilities) {
  const skillLines = Object.values(PROFESSIONS).map(String);
  return abilities.filter(function isRankedRecipe(ability) {
    return skillLines.indexOf(ability.SkillLine) !== -1 && Number(ability.TrivialSkillLineRankHigh) > 0;
  });
}

function plannerData() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(RECIPES_FILE, "utf8"), context);
  vm.runInContext(fs.readFileSync(CRAFTING_ITEMS_FILE, "utf8"), context);
  return context.window;
}

function unnamedRecipeNames(recipes, craftingItems, spellNames, abilities) {
  const names = new Map();
  for (const name of spellNames) {
    names.set(name.ID, name.Name_lang);
  }
  const spells = new Map();
  for (const ability of abilities) {
    spells.set(ability.ID, ability.Spell);
  }
  const unnamed = {};
  for (const recipe of recipes) {
    const spellName = names.get(spells.get(String(recipe.id)));
    if (!craftingItems[recipe.itemId] && spellName) {
      unnamed[recipe.id] = spellName;
    }
  }
  return unnamed;
}

function patternSkillRanks(recipes, items) {
  const requiredRanks = new Map();
  for (const item of items) {
    requiredRanks.set(item.ID, Number(item.RequiredSkillRank));
  }
  const ranks = new Map();
  for (const recipe of recipes) {
    if (recipe.teachingItemId && requiredRanks.get(String(recipe.teachingItemId)) > 0) {
      ranks.set(String(recipe.id), requiredRanks.get(String(recipe.teachingItemId)));
    }
  }
  return ranks;
}

function learnLevel(row, yellow) {
  if (row === undefined || !hasColors(row)) {
    return yellow;
  }
  if (row.colors[0] > 0) {
    return Math.min(row.colors[0], yellow);
  }
  return Math.min(row.learnedAt || yellow, yellow);
}

function recipeLevels(ability, row, patternRank) {
  const yellow = Number(ability.TrivialSkillLineRankLow);
  const grey = Number(ability.TrivialSkillLineRankHigh);
  let learnedAt = learnLevel(row, yellow);
  if (patternRank !== undefined) {
    learnedAt = patternRank;
  }
  if (ability.AcquireMethod === LEARNED_WITH_PROFESSION) {
    learnedAt = 1;
  }
  return [learnedAt, yellow, Math.floor((yellow + grey) / 2), grey];
}

function isLearnedElsewhere(row) {
  return row === undefined || (row.source.length > 0 && row.source.indexOf(TRAINER_SOURCE) === -1);
}

function recipesNotFromTrainers(recipes, abilities, wowheadRows, recipeCosts) {
  const spells = new Map();
  for (const ability of abilities) {
    spells.set(Number(ability.ID), Number(ability.Spell));
  }
  return recipes.filter(function isNotTrained(recipe) {
    return spells.has(recipe.id) && !recipe.teachingItemId && recipeCosts[recipe.id] === undefined && isLearnedElsewhere(wowheadRows.get(spells.get(recipe.id)));
  }).map(function idOf(recipe) {
    return recipe.id;
  }).sort(function byNumber(first, second) {
    return first - second;
  });
}

function hasColors(row) {
  return Array.isArray(row.colors) && row.colors.length === 4;
}

async function main() {
  const build = await latestBuild();
  const abilities = professionAbilities(await wagoTable("SkillLineAbility", build));
  const planner = plannerData();
  const patternRanks = patternSkillRanks(planner.FOREVER_RECIPES, await wagoTable("ItemSparse", build));
  const recipeNames = unnamedRecipeNames(planner.FOREVER_RECIPES, planner.FOREVER_CRAFTING_ITEMS, await wagoTable("SpellName", build), abilities);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const wowheadRows = new Map();
  const rankCosts = {};
  try {
    for (const name of Object.keys(PROFESSIONS)) {
      const skillPage = await professionRecipes(browser, name, PROFESSIONS[name]);
      for (const row of skillPage.recipes) {
        wowheadRows.set(row.id, row);
      }
      rankCosts[name] = {};
      for (const rank of skillPage.ranks) {
        const rankName = rank.rank.trim();
        rankCosts[name][rankName] = Math.max(rankCosts[name][rankName] || 0, rank.trainingCost);
      }
      console.error(name + ": " + skillPage.recipes.length + " recipes and " + skillPage.ranks.length + " ranks on Wowhead");
    }
  } finally {
    await browser.close();
  }
  const recipeCosts = {};
  for (const ability of abilities) {
    const row = wowheadRows.get(Number(ability.Spell));
    if (row !== undefined && row.trainingCost > 0) {
      recipeCosts[ability.ID] = row.trainingCost;
    }
  }
  const levels = {};
  let compared = 0;
  let mismatched = 0;
  let withoutLearnLevel = 0;
  for (const ability of abilities) {
    const row = wowheadRows.get(Number(ability.Spell));
    levels[ability.ID] = recipeLevels(ability, row, patternRanks.get(ability.ID));
    if (row === undefined || !hasColors(row)) {
      withoutLearnLevel += 1;
      continue;
    }
    compared += 1;
    if (Number(ability.TrivialSkillLineRankLow) !== row.colors[1] || Number(ability.TrivialSkillLineRankHigh) !== row.colors[3]) {
      mismatched += 1;
    }
  }
  console.error("Checked against the game files: " + mismatched + " of " + compared + " recipes differ in yellow or grey");
  console.error(withoutLearnLevel + " recipes have no learn level on Wowhead; they start at yellow");
  if (compared === 0 || mismatched / compared > MAXIMUM_MISMATCH_SHARE) {
    throw new Error("Too many recipes disagree with the game files; not writing " + OUTPUT_FILE);
  }
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_RECIPE_LEVELS = " + JSON.stringify(levels) + ";\nwindow.FOREVER_RECIPE_NAMES = " + JSON.stringify(recipeNames) + ";\n");
  console.error("Wrote " + Object.keys(levels).length + " recipes to " + path.relative(ROOT, OUTPUT_FILE));
  const notFromTrainers = recipesNotFromTrainers(planner.FOREVER_RECIPES, abilities, wowheadRows, recipeCosts);
  fs.writeFileSync(TRAINING_FILE, "window.FOREVER_TRAINING_COSTS = " + JSON.stringify({ recipes: recipeCosts, ranks: rankCosts, notFromTrainers: notFromTrainers }) + ";\n");
  console.error("Wrote trainer fees for " + Object.keys(recipeCosts).length + " recipes and the ranks of " + Object.keys(rankCosts).length + " professions, and " + notFromTrainers.length + " recipes no trainer teaches, to " + path.relative(ROOT, TRAINING_FILE));
}

main();
