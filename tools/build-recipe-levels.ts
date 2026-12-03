import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";
import type { Recipe } from "../web/src/crafting-plan.ts";
import { ROOT, latestBuild, wait, wagoTable } from "./wago.ts";
import type { WagoRow } from "./wago.ts";
import { publicData, writePublicData } from "./public-data.ts";

interface WowheadRecipe {
  id: number;
  name: string;
  colors: number[];
  learnedAt: number;
  trainingCost: number;
  source: number[];
}

interface WowheadRank {
  rank: string;
  learnedAt: number;
  trainingCost: number;
}

interface SkillPage {
  recipes: WowheadRecipe[] | null;
  ranks: WowheadRank[];
}

interface WowheadRow {
  id: number;
  name: string;
  colors: number[];
  learnedat: number;
  trainingcost?: number;
  source?: number[];
  rank?: unknown;
}

interface WowheadWindow {
  g_listviews?: Record<string, { id: string; data?: WowheadRow[] }>;
}

const CACHE_DIRECTORY = path.join(ROOT, "data", "cache", "wowhead");
const OUTPUT_FILE = "recipe-levels.js";
const TRAINING_FILE = "training-costs.js";
const WOWHEAD_SKILL_URL = "https://www.wowhead.com/forever/skill=";
const PAGE_SETTLE_MILLISECONDS = 6000;
const PAGE_PAUSE_MILLISECONDS = 4000;
const BROWSER_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";
const CACHE_DAYS = 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const MAXIMUM_MISMATCH_SHARE = 0.05;
const LEARNED_WITH_PROFESSION = "1";
const TRAINER_SOURCE = 6;
const PROFESSIONS: Record<string, number> = {
  Alchemy: 171,
  Blacksmithing: 164,
  Cooking: 185,
  Enchanting: 333,
  Engineering: 202,
  "First Aid": 129,
  Leatherworking: 165,
  Tailoring: 197
};

function cacheFile(skillId: number): string {
  return path.join(CACHE_DIRECTORY, "skill-" + skillId + "-v3.json");
}

function isFresh(file: string): boolean {
  return fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * DAY_IN_MILLISECONDS;
}

function readSkillPage(): SkillPage {
  const views = Object.values((window as unknown as WowheadWindow).g_listviews || {});
  const page: SkillPage = { recipes: null, ranks: [] };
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
        return { rank: String(row.rank), learnedAt: row.learnedat, trainingCost: row.trainingcost || 0 };
      });
    }
  }
  return page;
}

async function professionRecipes(browser: Browser, name: string, skillId: number): Promise<SkillPage> {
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

function professionAbilities(abilities: WagoRow[]): WagoRow[] {
  const skillLines = Object.values(PROFESSIONS).map(String);
  return abilities.filter(function isRankedRecipe(ability) {
    return skillLines.indexOf(ability.SkillLine) !== -1 && Number(ability.TrivialSkillLineRankHigh) > 0;
  });
}

function unnamedRecipeNames(recipes: Recipe[], craftingItems: Window["FOREVER_CRAFTING_ITEMS"], spellNames: WagoRow[], abilities: WagoRow[]): Record<string, string> {
  const names = new Map<string, string>();
  for (const name of spellNames) {
    names.set(name.ID, name.Name_lang);
  }
  const spells = new Map<string, string>();
  for (const ability of abilities) {
    spells.set(ability.ID, ability.Spell);
  }
  const unnamed: Record<string, string> = {};
  for (const recipe of recipes) {
    const spellName = names.get(spells.get(String(recipe.id)) || "");
    if (!craftingItems[String(recipe.itemId)] && spellName) {
      unnamed[recipe.id] = spellName;
    }
  }
  return unnamed;
}

function patternSkillRanks(recipes: Recipe[], items: WagoRow[]): Map<string, number> {
  const requiredRanks = new Map<string, number>();
  for (const item of items) {
    requiredRanks.set(item.ID, Number(item.RequiredSkillRank));
  }
  const ranks = new Map<string, number>();
  for (const recipe of recipes) {
    const requiredRank = requiredRanks.get(String(recipe.teachingItemId)) || 0;
    if (recipe.teachingItemId && requiredRank > 0) {
      ranks.set(String(recipe.id), requiredRank);
    }
  }
  return ranks;
}

function learnLevel(row: WowheadRecipe | undefined, yellow: number): number {
  if (row === undefined || !hasColors(row)) {
    return yellow;
  }
  if (row.colors[0] > 0) {
    return Math.min(row.colors[0], yellow);
  }
  return Math.min(row.learnedAt || yellow, yellow);
}

function recipeLevels(ability: WagoRow, row: WowheadRecipe | undefined, patternRank: number | undefined): [number, number, number, number] {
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

function isLearnedElsewhere(row: WowheadRecipe | undefined): boolean {
  return row === undefined || (row.source.length > 0 && row.source.indexOf(TRAINER_SOURCE) === -1);
}

function recipesNotFromTrainers(recipes: Recipe[], abilities: WagoRow[], wowheadRows: Map<number, WowheadRecipe>, recipeCosts: Record<string, number>): number[] {
  const spells = new Map<number, number>();
  for (const ability of abilities) {
    spells.set(Number(ability.ID), Number(ability.Spell));
  }
  return recipes.filter(function isNotTrained(recipe) {
    const spell = spells.get(recipe.id);
    return spell !== undefined && !recipe.teachingItemId && recipeCosts[recipe.id] === undefined && isLearnedElsewhere(wowheadRows.get(spell));
  }).map(function idOf(recipe) {
    return recipe.id;
  }).sort(function byNumber(first, second) {
    return first - second;
  });
}

function hasColors(row: WowheadRecipe): boolean {
  return Array.isArray(row.colors) && row.colors.length === 4;
}

async function main(): Promise<void> {
  const build = await latestBuild();
  const abilities = professionAbilities(await wagoTable("SkillLineAbility", build));
  const recipes = publicData("recipes.js", "FOREVER_RECIPES");
  const patternRanks = patternSkillRanks(recipes, await wagoTable("ItemSparse", build));
  const recipeNames = unnamedRecipeNames(recipes, publicData("crafting-items.js", "FOREVER_CRAFTING_ITEMS"), await wagoTable("SpellName", build), abilities);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const wowheadRows = new Map<number, WowheadRecipe>();
  const rankCosts: Record<string, Record<string, number>> = {};
  try {
    for (const name of Object.keys(PROFESSIONS)) {
      const skillPage = await professionRecipes(browser, name, PROFESSIONS[name]);
      for (const row of skillPage.recipes || []) {
        wowheadRows.set(row.id, row);
      }
      rankCosts[name] = {};
      for (const rank of skillPage.ranks) {
        const rankName = rank.rank.trim();
        rankCosts[name][rankName] = Math.max(rankCosts[name][rankName] || 0, rank.trainingCost);
      }
      console.error(name + ": " + (skillPage.recipes || []).length + " recipes and " + skillPage.ranks.length + " ranks on Wowhead");
    }
  } finally {
    await browser.close();
  }
  const recipeCosts: Record<string, number> = {};
  for (const ability of abilities) {
    const row = wowheadRows.get(Number(ability.Spell));
    if (row !== undefined && row.trainingCost > 0) {
      recipeCosts[ability.ID] = row.trainingCost;
    }
  }
  const levels: Record<string, [number, number, number, number]> = {};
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
  writePublicData(OUTPUT_FILE, { FOREVER_RECIPE_LEVELS: levels, FOREVER_RECIPE_NAMES: recipeNames });
  console.error("Wrote " + Object.keys(levels).length + " recipes to web/public/data/" + OUTPUT_FILE);
  const notFromTrainers = recipesNotFromTrainers(recipes, abilities, wowheadRows, recipeCosts);
  writePublicData(TRAINING_FILE, { FOREVER_TRAINING_COSTS: { recipes: recipeCosts, ranks: rankCosts, notFromTrainers: notFromTrainers } });
  console.error("Wrote trainer fees for " + Object.keys(recipeCosts).length + " recipes and the ranks of " + Object.keys(rankCosts).length + " professions, and " + notFromTrainers.length + " recipes no trainer teaches, to web/public/data/" + TRAINING_FILE);
}

main();
