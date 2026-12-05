import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";
import { ROOT, wait } from "./wago.ts";
import { PROFESSIONS, WOWHEAD_RECIPES_FILE, gameRecipeFiles, hasTooManyMismatches, recipeData, reportCheck, writeRecipeData } from "./build-recipe-levels.ts";
import type { WowheadRecipe, WowheadRecipes } from "./build-recipe-levels.ts";
import { publicData } from "./public-data.ts";

interface PageRecipe extends WowheadRecipe {
  id: number;
  name: string;
}

interface WowheadRank {
  id: number;
  rank: string;
  learnedAt: number;
  trainingCost: number;
}

interface SkillPage {
  recipes: PageRecipe[] | null;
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

interface OpenBrowser {
  browser: Browser | null;
}

const CACHE_DIRECTORY = path.join(ROOT, "data", "cache", "wowhead");
const WOWHEAD_SKILL_URL = "https://www.wowhead.com/forever/skill=";
const WOWHEAD_SPELL_URL = "https://www.wowhead.com/forever/spell=";
const NO_LEARN_LEVEL = 9999;
const PAGE_SETTLE_MILLISECONDS = 6000;
const PAGE_PAUSE_MILLISECONDS = 4000;
const BROWSER_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";
const CACHE_DAYS = 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function skillCacheFile(skillId: number): string {
  return path.join(CACHE_DIRECTORY, "skill-" + skillId + "-v4.json");
}

function trainersCacheFile(spellId: number): string {
  return path.join(CACHE_DIRECTORY, "spell-" + spellId + "-trainers-v1.json");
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
        return { id: row.id, rank: String(row.rank), learnedAt: row.learnedat, trainingCost: row.trainingcost || 0 };
      });
    }
  }
  return page;
}

function readTaughtBy(): number[] | null {
  const listViews = (window as unknown as WowheadWindow).g_listviews;
  if (!listViews) {
    return null;
  }
  for (const view of Object.values(listViews)) {
    if (view.id === "taught-by-npc" && view.data) {
      return view.data.map(function npcIdOf(row) {
        return row.id;
      });
    }
  }
  return [];
}

async function browserOf(open: OpenBrowser): Promise<Browser> {
  if (open.browser === null) {
    open.browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  }
  return open.browser;
}

async function readPage<Result>(open: OpenBrowser, url: string, read: () => Result): Promise<Result> {
  const browser = await browserOf(open);
  const page = await browser.newPage({ userAgent: BROWSER_USER_AGENT });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await wait(PAGE_SETTLE_MILLISECONDS);
  const result = await page.evaluate(read);
  await page.close();
  await wait(PAGE_PAUSE_MILLISECONDS);
  return result;
}

function writeCache(file: string, value: unknown): void {
  fs.mkdirSync(CACHE_DIRECTORY, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value));
}

async function professionPage(open: OpenBrowser, name: string, skillId: number): Promise<SkillPage> {
  const file = skillCacheFile(skillId);
  if (isFresh(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  const skillPage = await readPage(open, WOWHEAD_SKILL_URL + skillId, readSkillPage);
  if (skillPage.recipes === null || skillPage.recipes.length === 0) {
    throw new Error("No recipe list on Wowhead's " + name + " page");
  }
  writeCache(file, skillPage);
  return skillPage;
}

async function rankTrainers(open: OpenBrowser, name: string, rank: WowheadRank): Promise<number[]> {
  const file = trainersCacheFile(rank.id);
  if (isFresh(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  const trainers = await readPage(open, WOWHEAD_SPELL_URL + rank.id, readTaughtBy);
  if (trainers === null) {
    throw new Error("No spell data on Wowhead's page for " + rank.rank + " " + name);
  }
  writeCache(file, trainers);
  return trainers;
}

function hasLearnLevel(rank: WowheadRank): boolean {
  return rank.learnedAt < NO_LEARN_LEVEL;
}

function recipeFacts(row: PageRecipe): WowheadRecipe {
  return { colors: row.colors, learnedAt: row.learnedAt, trainingCost: row.trainingCost, source: row.source };
}

async function wowheadRecipes(): Promise<WowheadRecipes> {
  const open: OpenBrowser = { browser: null };
  const facts: WowheadRecipes = { ranks: {}, rankTrainers: {}, recipes: {} };
  try {
    for (const name of Object.keys(PROFESSIONS)) {
      const skillPage = await professionPage(open, name, PROFESSIONS[name]);
      for (const row of skillPage.recipes || []) {
        facts.recipes[row.id] = recipeFacts(row);
      }
      facts.ranks[name] = {};
      for (const rank of skillPage.ranks) {
        const rankName = rank.rank.trim();
        facts.ranks[name][rankName] = Math.max(facts.ranks[name][rankName] || 0, rank.trainingCost);
      }
      facts.rankTrainers[name] = {};
      for (const rank of skillPage.ranks.filter(hasLearnLevel)) {
        facts.rankTrainers[name][rank.rank.trim()] = await rankTrainers(open, name, rank);
      }
      console.error(name + ": " + (skillPage.recipes || []).length + " recipes and " + skillPage.ranks.length + " ranks on Wowhead");
    }
  } finally {
    if (open.browser !== null) {
      await open.browser.close();
    }
  }
  return facts;
}

function wowheadRecipesText(facts: WowheadRecipes): string {
  const lines = ["{", "  \"ranks\": " + JSON.stringify(facts.ranks) + ",", "  \"rankTrainers\": " + JSON.stringify(facts.rankTrainers) + ",", "  \"recipes\": {"];
  const spellIds = Object.keys(facts.recipes);
  spellIds.forEach(function addRecipe(spellId, index) {
    let line = "    \"" + spellId + "\": " + JSON.stringify(facts.recipes[spellId]);
    if (index < spellIds.length - 1) {
      line += ",";
    }
    lines.push(line);
  });
  lines.push("  }", "}", "");
  return lines.join("\n");
}

async function main(): Promise<void> {
  const wowhead = await wowheadRecipes();
  const data = recipeData(publicData("recipes.js", "FOREVER_RECIPES"), publicData("crafting-items.js", "FOREVER_CRAFTING_ITEMS"), await gameRecipeFiles(), wowhead);
  reportCheck(data.check);
  if (hasTooManyMismatches(data.check)) {
    throw new Error("Too many recipes disagree with the game files; not writing " + path.relative(ROOT, WOWHEAD_RECIPES_FILE));
  }
  fs.writeFileSync(WOWHEAD_RECIPES_FILE, wowheadRecipesText(wowhead));
  console.error("Wrote " + Object.keys(wowhead.recipes).length + " Wowhead recipes to " + path.relative(ROOT, WOWHEAD_RECIPES_FILE));
  writeRecipeData(data, wowhead);
}

main();
