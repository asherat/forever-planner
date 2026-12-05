import test from "node:test";
import assert from "node:assert/strict";
import { hasTooManyMismatches, recipeData } from "../tools/build-recipe-levels.ts";
import type { GameRecipeFiles, WowheadRecipes } from "../tools/build-recipe-levels.ts";
import type { WagoRow } from "../tools/wago.ts";
import type { Recipe } from "../web/src/crafting-plan.ts";

const ENGINEERING = "202";

function ability(id: number, spell: number, yellow: number, grey: number, acquireMethod?: string): WagoRow {
  return { ID: String(id), Spell: String(spell), SkillLine: ENGINEERING, TrivialSkillLineRankLow: String(yellow), TrivialSkillLineRankHigh: String(grey), AcquireMethod: acquireMethod || "0" };
}

function recipe(id: number, itemId: number, teachingItemId?: number): Recipe {
  return { id: id, profession: "Engineering", itemId: itemId, quantity: 1, reagents: [], teachingItemId: teachingItemId };
}

const FILES: GameRecipeFiles = {
  abilities: [
    ability(100, 1000, 40, 60),
    ability(101, 1001, 245, 265),
    ability(102, 1002, 30, 50, "1"),
    ability(103, 1003, 150, 170),
    ability(104, 1004, 200, 220),
    { ID: "105", Spell: "1005", SkillLine: "333", TrivialSkillLineRankLow: "0", TrivialSkillLineRankHigh: "0", AcquireMethod: "0" }
  ],
  items: [{ ID: "7192", RequiredSkillRank: "130" }],
  spellNames: [{ ID: "1004", Name_lang: "Goblin Mining Charge" }],
  spellEffects: [
    { SpellID: "19886", Effect: "36", EffectTriggerSpell: "3413" },
    { SpellID: "3413", Effect: "118", EffectMiscValue_0: "185", EffectBasePointsF: "3" },
    { SpellID: "19889", Effect: "36", EffectTriggerSpell: "7732" },
    { SpellID: "7732", Effect: "118", EffectMiscValue_0: "356", EffectBasePointsF: "3" },
    { SpellID: "7193", Effect: "36", EffectTriggerSpell: "1001" }
  ],
  itemEffects: [{ ID: "50", SpellID: "19886" }, { ID: "51", SpellID: "19889" }, { ID: "52", SpellID: "7193" }],
  itemEffectLinks: [{ ItemEffectID: "50", ItemID: "250000" }, { ItemEffectID: "50", ItemID: "16072" }, { ItemEffectID: "51", ItemID: "16083" }, { ItemEffectID: "52", ItemID: "7192" }]
};

const RECIPES: Recipe[] = [recipe(100, 5000), recipe(101, 7189, 7192), recipe(102, 5002), recipe(103, 5003), recipe(104, 5004)];

const CRAFTING_ITEMS: Window["FOREVER_CRAFTING_ITEMS"] = { 5000: { name: "Bolt", quality: "COMMON", icon: null }, 7189: { name: "Goblin Rocket Boots", quality: "RARE", icon: null }, 5002: { name: "Copper Tube", quality: "COMMON", icon: null }, 5003: { name: "Flare", quality: "COMMON", icon: null } };

const WOWHEAD: WowheadRecipes = {
  ranks: { Engineering: { Apprentice: 10 } },
  rankTrainers: { Engineering: { Expert: [11017] } },
  recipes: {
    1000: { colors: [20, 40, 50, 60], learnedAt: 20, trainingCost: 100, source: [6] },
    1001: { colors: [225, 245, 255, 265], learnedAt: 225, trainingCost: 0, source: [2] },
    1003: { colors: [0, 150, 160, 170], learnedAt: 150, trainingCost: 0, source: [2] }
  }
};

test("a trainer recipe starts at Wowhead's orange and costs Wowhead's fee; yellow and grey come from the game files", function aTrainerRecipeStartsAtOrange() {
  const data = recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD);
  assert.deepEqual(data.levels["100"], [20, 40, 50, 60]);
  assert.equal(data.recipeCosts["100"], 100);
});

test("a recipe with a pattern is learned at the pattern's required skill and is never left out as untaught", function aPatternRecipeIsLearnedAtItsSkill() {
  const data = recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD);
  assert.deepEqual(data.levels["101"], [130, 245, 255, 265]);
  assert.equal(data.notFromTrainers.includes(101), false);
});

test("a recipe that comes with the profession starts at 1, and one Wowhead doesn't list starts at yellow", function aProfessionRecipeStartsAtOne() {
  const data = recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD);
  assert.deepEqual(data.levels["102"], [1, 30, 40, 50]);
  assert.deepEqual(data.levels["104"], [200, 200, 210, 220]);
  assert.equal(data.levels["105"], undefined);
});

test("a recipe without a pattern or fee that Wowhead says comes from elsewhere is one no trainer teaches", function aRecipeNoTrainerTeaches() {
  const data = recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD);
  assert.deepEqual(data.notFromTrainers, [102, 103, 104]);
});

test("a recipe whose product isn't a known item is named after its spell", function aRecipeNamedAfterItsSpell() {
  assert.deepEqual(recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD).names, { 104: "Goblin Mining Charge" });
});

test("a book whose use teaches a profession's rank is that rank's book; other professions and patterns aren't", function rankBooks() {
  assert.deepEqual(recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD).rankBooks, { Cooking: { Expert: 16072 } });
});

test("of two books for one rank, the one in the game's item table wins, else the lower ID", function preferredBook() {
  const withLaterBookInGameFiles = Object.assign({}, FILES, { items: [{ ID: "250000" }] });
  assert.deepEqual(recipeData(RECIPES, CRAFTING_ITEMS, withLaterBookInGameFiles, WOWHEAD).rankBooks, { Cooking: { Expert: 250000 } });
});

test("too many recipes that disagree with the game files on yellow or grey mean Wowhead's data is out of date", function tooManyMismatches() {
  const data = recipeData(RECIPES, CRAFTING_ITEMS, FILES, WOWHEAD);
  assert.deepEqual(data.check, { compared: 3, mismatched: 0, withoutLearnLevel: 2 });
  assert.equal(hasTooManyMismatches(data.check), false);
  assert.equal(hasTooManyMismatches({ compared: 100, mismatched: 6, withoutLearnLevel: 0 }), true);
  assert.equal(hasTooManyMismatches({ compared: 0, mismatched: 0, withoutLearnLevel: 9 }), true);
});
