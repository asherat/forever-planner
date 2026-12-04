import test from "node:test";
import assert from "node:assert/strict";
import { resetPlanner } from "./helpers/realm.ts";
import { auction, questieDetails, questieItem, tsmPrices } from "./helpers/fixtures.ts";
import { defaultCraftingList, planList } from "../web/src/crafting-plan.ts";
import type { CraftingEntry, PlanMode, ShoppingLine, TakingLine } from "../web/src/crafting-plan.ts";
import { buildGuide } from "../web/src/profession-guide.ts";
import type { Guide, GuideStep } from "../web/src/profession-guide.ts";
import type { RecipeLevels } from "../web/src/profession-recipes.ts";
import { state } from "../web/src/state.ts";
import type { TsmPrices } from "../web/src/tsm.ts";
import type { Character, SavedGuide } from "../web/src/types.ts";
import { crafting } from "../web/src/ui/crafting-settings.ts";
import { currentSupply } from "../web/src/ui/price-scope.ts";
import { entryMoves, entryVerdict, inventorySettings, shoppingExportLines, shoppingListRows, takingListRows } from "../web/src/ui/crafting-page.ts";
import type { SearchSuggestion } from "../web/src/ui/crafting-page.ts";
import { activeOptionId, chosenSearchItem, pointedSuggestionTooltip, searchIconClasses, searchItemIcon, searchOptionClasses, searchOptionId } from "../web/src/ui/crafting-item-search.ts";
import { craftedItemTooltip } from "../web/src/ui/item-tooltip.ts";
import { hiddenSettingsPanels, settingsTabRows, sourceStatusRows } from "../web/src/ui/settings.ts";
import { checkLineClasses, checkTextClasses, groupHeadTag, groupPanelClasses, groupWrapperAttributes, groupWrapperTag, skipPlanningKey, visibleSkipNote } from "../web/src/ui/profession-checklist.ts";
import type { ChecklistGroup, ChecklistItem, ChecklistLine, GroupSummary, LessonRow, SkipNote } from "../web/src/ui/profession-checklist.ts";
import { guideStepClasses, knownCraftedItemId, learnStepClasses, materialChevronClasses, materialExpandLabel, stepNetClasses, stepReagentsText } from "../web/src/ui/profession-step-rows.ts";
import { characterOptions, makePlansLabel, skippedPatternsOf } from "../web/src/ui/profession-page.ts";
import { madeText, otherPlanTotalsOf, planTotals, stagesOf, summaryOf } from "../web/src/ui/profession-stage-rows.ts";
import { MAKING_PLAN_LABEL, planning } from "../web/src/ui/planning.ts";

const LEATHER = 2318;
const THREAD = 2320;
const ARMOR = 5000;
const LINEN = 2589;
const WOOL = 2592;

interface CraftingSetUp {
  prices: TsmPrices["prices"];
  overrides?: Record<string, PlanMode>;
}

function setUpCrafting(options: CraftingSetUp): void {
  const { snapshot } = resetPlanner();
  snapshot.faction = "Horde";
  window.FOREVER_CRAFTING_ITEMS = {
    [LEATHER]: { name: "Light Leather", quality: "COMMON", icon: 1, vendorPrice: 0 },
    [THREAD]: { name: "Coarse Thread", quality: "COMMON", icon: 2, vendorPrice: 10 },
    [ARMOR]: { name: "Leather Armor", quality: "UNCOMMON", icon: 3, vendorPrice: 0 }
  };
  window.FOREVER_RECIPES = [{ id: 1, profession: "Leatherworking", itemId: ARMOR, quantity: 1, reagents: [[LEATHER, 4], [THREAD, 2]] }];
  window.FOREVER_RECIPE_LEVELS = {};
  state.questie = questieDetails({ items: { [THREAD]: questieItem([{ type: "vendor", npc: "Supplier" }]) } });
  state.tsm = tsmPrices({ prices: options.prices });
  const entries: CraftingEntry[] = [{ itemId: ARMOR, quantity: 1 }];
  crafting.list = Object.assign(defaultCraftingList(), { entries: entries, overrides: options.overrides || {} });
}

function armorVerdict(options: CraftingSetUp) {
  setUpCrafting(options);
  return entryVerdict(planList(crafting.list, "Test Hero", currentSupply())[0]);
}

test("a craft's verdict says what crafting saves, what buying saves, or that it isn't for sale ready-made", function craftVerdicts() {
  assert.deepEqual(armorVerdict({ prices: { [LEATHER]: auction(50), [ARMOR]: auction(1000) } }), { isForSale: true, readyMade: 1000, hasSaving: true, saving: 780, hasLoss: false, loss: 0 });
  assert.deepEqual(armorVerdict({ prices: { [LEATHER]: auction(500), [ARMOR]: auction(1000) }, overrides: { [ARMOR]: "craft" } }), { isForSale: true, readyMade: 1000, hasSaving: false, saving: 0, hasLoss: true, loss: 1020 });
  assert.deepEqual(armorVerdict({ prices: { [LEATHER]: auction(50) } }), { isForSale: false, readyMade: 0, hasSaving: false, saving: 0, hasLoss: false, loss: 0 });
});

test("a craft's move buttons show only when it can move, and each is off where it can't go", function moveButtons() {
  assert.deepEqual(entryMoves(null, 2), { upDisabled: true, downDisabled: false, showsMoves: true });
  assert.deepEqual(entryMoves(0, null), { upDisabled: false, downDisabled: true, showsMoves: true });
  assert.deepEqual(entryMoves(null, null), { upDisabled: true, downDisabled: true, showsMoves: false });
});

function shoppingLine(itemId: number, quantity: number, cost: number, where: string | null): ShoppingLine {
  let offer = null;
  if (where !== null) {
    offer = { price: cost / quantity, where: where };
  }
  return { itemId: itemId, quantity: quantity, cost: cost, offer: offer, buyer: "" };
}

test("the shopping list shows each item's count, cost and where to buy it, or that it has no price", function shoppingList() {
  const lines = [shoppingLine(LEATHER, 3, 150, "auction house"), shoppingLine(THREAD, 4, 40, "vendor"), shoppingLine(ARMOR, 1, 0, null)];
  assert.deepEqual(shoppingListRows(lines), [
    { key: LEATHER, itemId: LEATHER, quantity: " ×3", hasPrice: true, cost: 150, where: " auction house" },
    { key: THREAD, itemId: THREAD, quantity: " ×4", hasPrice: true, cost: 40, where: " vendor" },
    { key: ARMOR, itemId: ARMOR, quantity: " ×1", hasPrice: false, cost: 0, where: "" }
  ]);
  assert.deepEqual(shoppingExportLines(lines), [
    { itemId: LEATHER, quantity: 3, fromVendor: false },
    { itemId: THREAD, quantity: 4, fromVendor: true },
    { itemId: ARMOR, quantity: 1, fromVendor: false }
  ]);
});

test("what to take from your characters says how many and where each one keeps them", function takingList() {
  const lines: TakingLine[] = [{ character: "Alt", itemId: LEATHER, places: { bags: 2, bank: 3 }, count: 5, recipient: "" }];
  assert.deepEqual(takingListRows(lines), [{ key: "Alt|" + LEATHER, itemId: LEATHER, count: " ×5", places: "Alt: 2 in bags, 3 in bank" }]);
});

test("the character boxes lock while the crafting list doesn't use your characters' materials", function inventoryLock() {
  crafting.list = defaultCraftingList();
  crafting.list.useInventory = true;
  assert.deepEqual(inventorySettings(), { useInventory: true, isLocked: false });
  crafting.list.useInventory = false;
  assert.deepEqual(inventorySettings(), { useInventory: false, isLocked: true });
});

function suggestion(itemId: number, name: string): SearchSuggestion {
  return { itemId: itemId, name: name, before: "", match: name, after: "", qualityClass: "quality-common", professions: "Leatherworking" };
}

test("the item search shows the chosen item's icon, or the search icon before anything is chosen", function searchIcon() {
  setUpCrafting({ prices: {} });
  assert.equal(chosenSearchItem(null), null);
  const chosen = chosenSearchItem(suggestion(ARMOR, "Leather Armor"));
  assert.equal(chosen?.name, "Leather Armor");
  assert.equal(searchItemIcon(LEATHER).name, "Light Leather");
  assert.equal(searchIconClasses(chosen), "item-search-icon is-chosen");
  assert.equal(searchIconClasses(null), "item-search-icon");
});

test("the item search shows the pointed suggestion's tooltip only while the list is open", function pointedTooltip() {
  setUpCrafting({ prices: {} });
  const suggestions = [suggestion(LEATHER, "Light Leather"), suggestion(ARMOR, "Leather Armor")];
  assert.deepEqual(pointedSuggestionTooltip(true, 1, suggestions), craftedItemTooltip(ARMOR));
  assert.equal(pointedSuggestionTooltip(false, 1, suggestions), null);
  assert.equal(pointedSuggestionTooltip(true, -1, suggestions), null);
  assert.equal(pointedSuggestionTooltip(true, 2, suggestions), null);
});

test("the item search marks the highlighted option and points the field at it while the list is open", function highlightedOption() {
  assert.equal(searchOptionId(3), "crafting-search-option-3");
  assert.equal(activeOptionId(true, 2), "crafting-search-option-2");
  assert.equal(activeOptionId(true, -1), undefined);
  assert.equal(activeOptionId(false, 2), undefined);
  assert.equal(searchOptionClasses(2, 2), "item-search-option is-highlighted");
  assert.equal(searchOptionClasses(1, 2), "item-search-option");
});

test("the settings tabs select the open tab, let only it take focus, and hide the other panels", function settingsTabs() {
  assert.deepEqual(settingsTabRows("folder"), [
    { key: "characters", label: "Characters", id: "settings-tab-characters", panel: "settings-panel-characters", selected: false, tabIndex: -1 },
    { key: "folder", label: "WoW folder", id: "settings-tab-folder", panel: "settings-panel-folder", selected: true, tabIndex: 0 },
    { key: "backup", label: "Backup", id: "settings-tab-backup", panel: "settings-panel-backup", selected: false, tabIndex: -1 }
  ]);
  assert.deepEqual(hiddenSettingsPanels("backup"), { characters: true, folder: true, backup: false });
});

test("the WoW folder settings tick each data source that was found", function sourceChecklist() {
  resetPlanner();
  state.questie = questieDetails({});
  const rows = sourceStatusRows();
  assert.deepEqual(rows.map(function classOf(row) { return [row.key, row.className]; }), [
    ["addon-status", ""], ["questie-status", "source-found"], ["tsm-status", ""], ["inventory-status", ""]
  ]);
  assert.equal(rows[1].text, "Questie test: sources for 0 items.");
});

function checklistLine(fields: Partial<ChecklistLine>): ChecklistLine {
  const line: ChecklistLine = { key: "a", tick: "bought", done: false, label: "Buy", labelStart: "Buy", person: "", personClass: "", labelEnd: "", note: "", items: [], hasCost: true, hasPrice: true, cost: 100, postage: 0, pattern: null };
  return Object.assign(line, fields);
}

function checklistGroup(folds: boolean): ChecklistGroup {
  return { key: "shop", number: 2, look: { icon: "", nameClass: "" }, name: "Test Hero", place: "", title: "", subtitle: "", lines: [], bags: [], isShop: true, folds: folds };
}

function summary(done: boolean): GroupSummary {
  return { progress: "", cost: 0, done: done };
}

test("a checklist group that folds is a details box, open until everything in it is ticked", function foldingGroup() {
  const group = checklistGroup(true);
  assert.equal(groupWrapperTag(group), "details");
  assert.equal(groupHeadTag(group), "summary");
  assert.deepEqual(groupWrapperAttributes(group, summary(false)), { open: true });
  assert.deepEqual(groupWrapperAttributes(group, summary(true)), { open: false });
});

test("a checklist group that never folds is a plain section, and a finished group is marked done", function plainGroup() {
  const group = checklistGroup(false);
  assert.equal(groupWrapperTag(group), "section");
  assert.equal(groupHeadTag(group), "div");
  assert.deepEqual(groupWrapperAttributes(group, summary(true)), {});
  assert.equal(groupPanelClasses(summary(true)), "panel guide-group guide-group-done");
  assert.equal(groupPanelClasses(summary(false)), "panel guide-group");
});

function checklistItem(key: string): ChecklistItem {
  return { key: key, itemId: LINEN, quantity: "2×", detail: "" };
}

test("a checklist line stacks several items and is marked when ticked", function checklistLineLayout() {
  assert.equal(checkTextClasses(checklistLine({ items: [checklistItem("a")] })), "guide-check-text");
  assert.equal(checkTextClasses(checklistLine({ items: [checklistItem("a"), checklistItem("b")] })), "guide-check-text guide-check-stacked");
  assert.equal(checkLineClasses(checklistLine({ done: true })), "guide-check-line guide-check-done");
  assert.equal(checkLineClasses(checklistLine({ done: false })), "guide-check-line");
});

function patternLine(skipNote: SkipNote | null): ChecklistLine {
  const pattern: LessonRow = { key: 7, name: "Great Rage Potion", where: "from skill 186", cost: 1800, hasCost: true, source: { text: "", lines: [] }, skipNote: skipNote, fromVendor: false };
  return checklistLine({ tick: "task", pattern: pattern });
}

test("a pattern's skip note hides while skipping that pattern makes the plan again", function skipNoteWhilePlanning() {
  const note: SkipNote = { text: "the plan costs ", copper: 12000, after: " more" };
  const line = patternLine(note);
  assert.equal(skipPlanningKey(line), "skip:7");
  assert.equal(skipPlanningKey(checklistLine({})), "");
  assert.equal(visibleSkipNote(line, ""), note);
  assert.equal(visibleSkipNote(line, "skip:8"), note);
  assert.equal(visibleSkipNote(line, "skip:7"), null);
  assert.equal(visibleSkipNote(checklistLine({}), ""), null);
});

test("a step, a part to make first and a recipe to learn are marked once ticked", function stepClasses() {
  assert.equal(guideStepClasses(true), "guide-step panel guide-step-done");
  assert.equal(guideStepClasses(false), "guide-step panel");
  assert.equal(learnStepClasses(true), "guide-step panel guide-learn-step guide-step-done");
  assert.equal(learnStepClasses(false), "guide-step panel guide-learn-step");
});

test("a step's net shows in green only when the step earns money", function stepNet() {
  assert.equal(stepNetClasses({ total: 112000, label: "Money back (vendor)", net: -21306, detail: "", hover: "" }), "guide-step-money-net gain-positive");
  assert.equal(stepNetClasses({ total: 89516, label: "Money back (vendor)", net: 1859, detail: "", hover: "" }), "guide-step-money-net");
  assert.equal(stepNetClasses(null), "guide-step-money-net");
});

function guideStep(fields: Partial<GuideStep>): GuideStep {
  const step: GuideStep = { recipeId: 0, itemId: null, from: 0, to: 0, crafts: 0, unitCost: 0, cost: 0, color: "orange", reagents: [] };
  return Object.assign(step, fields);
}

test("a step links its item only when the item data knows it, and lists the materials for all its crafts", function stepItemAndReagents() {
  window.FOREVER_CRAFTING_ITEMS = {
    [LINEN]: { name: "Linen Cloth", quality: "COMMON", icon: 1, vendorPrice: 0 },
    [WOOL]: { name: "Wool Cloth", quality: "COMMON", icon: 2, vendorPrice: 0 }
  };
  assert.equal(knownCraftedItemId(LINEN), LINEN);
  assert.equal(knownCraftedItemId(9999), null);
  assert.equal(knownCraftedItemId(null), null);
  assert.equal(stepReagentsText(guideStep({ crafts: 3, reagents: [[LINEN, 2], [WOOL, 1]] })), "6× Linen Cloth, 3× Wool Cloth");
});

test("a material's expand button turns its chevron and says whether it shows or hides the parts", function materialExpand() {
  assert.equal(materialChevronClasses(true), "material-chevron material-chevron-open");
  assert.equal(materialChevronClasses(false), "material-chevron");
  assert.equal(materialExpandLabel(true), "Hide what it's made from");
  assert.equal(materialExpandLabel(false), "Show what it's made from");
});

function guideOf(fields: Partial<Guide>): Guide {
  const guide: Guide = { profession: "Tailoring", from: 1, to: 1, steps: [], lessons: [], materials: [], total: 0, stuckAt: null };
  return Object.assign(guide, fields);
}

function savedPlan(guide: Guide): SavedGuide {
  return { createdAt: 0, guide: guide, doneSteps: [], boughtMaterials: [] };
}

test("the plan button offers new plans once the profession has one, and says so while it makes them", function makePlansButton() {
  const saved = savedPlan(guideOf({}));
  assert.equal(makePlansLabel(null, null), "Make a plan");
  assert.equal(makePlansLabel(saved, null), "Make new plans");
  assert.equal(makePlansLabel(null, saved), "Make new plans");
  planning.key = "form";
  try {
    assert.equal(makePlansLabel(null, null), MAKING_PLAN_LABEL);
  } finally {
    planning.key = "";
  }
});

test("skipped patterns are listed only for a saved plan", function skippedPatterns() {
  resetPlanner();
  window.FOREVER_RECIPES = [{ id: 1, profession: "Tailoring", itemId: 100, quantity: 1, reagents: [[LINEN, 1]] }];
  window.FOREVER_RECIPE_LEVELS = { 1: [1, 100, 120, 140] };
  window.FOREVER_RECIPE_NAMES = {};
  window.FOREVER_CRAFTING_ITEMS = { 100: { name: "Linen Shirt", quality: "COMMON", icon: 1, vendorPrice: 0 } };
  assert.deepEqual(skippedPatternsOf(null), []);
  assert.deepEqual(skippedPatternsOf(savedPlan(guideOf({ skippedRecipeIds: [1] }))), [{ recipeId: 1, name: "Linen Shirt", separator: "" }]);
});

test("the character choice lists only characters the addon has saved", function characterChoice() {
  resetPlanner();
  const bankAlt: Character = { slug: "bank-alt", displayName: "Bank Alt", hiddenItemIds: [] };
  state.settings.characters.push(bankAlt);
  assert.deepEqual(characterOptions(), [{ slug: "test-hero", name: "Test Hero" }]);
});

function ANYONE(): boolean {
  return true;
}

function linenPlan(): Character {
  const { character, snapshot } = resetPlanner();
  snapshot.faction = "Horde";
  window.FOREVER_CRAFTING_ITEMS = { [LINEN]: { name: "Linen Cloth", quality: "COMMON", icon: 1, vendorPrice: 0 } };
  window.FOREVER_TOOLS = { categories: {}, items: {} };
  window.FOREVER_RECIPES = [{ id: 1, profession: "Tailoring", itemId: 100, quantity: 1, reagents: [[LINEN, 1]] }];
  window.FOREVER_TRAINING_COSTS = undefined;
  window.FOREVER_STACK_SIZES = { [LINEN]: 20 };
  const levels: Record<string, RecipeLevels> = { 1: [1, 100, 120, 140] };
  window.FOREVER_RECIPE_LEVELS = levels;
  window.FOREVER_RECIPE_NAMES = {};
  state.questie = questieDetails({});
  state.tsm = tsmPrices({ prices: { [LINEN]: auction(10) }, scope: "Normal-Horde" });
  state.inventory = null;
  crafting.list = defaultCraftingList();
  return character;
}

test("without a saved plan the page has no stages, summary or totals, and with one it shows them", function planViews() {
  const character = linenPlan();
  const saved = savedPlan(buildGuide("Tailoring", 70, 80, { knownRecipeIds: [], canCraft: ANYONE, ownedTools: [] }, currentSupply()));
  assert.deepEqual(stagesOf(null, 70, character), []);
  assert.equal(summaryOf(null, []), null);
  assert.equal(otherPlanTotalsOf(null, 70, character), null);
  assert.equal(madeText(null, 70), "");
  const stages = stagesOf(saved, 70, character);
  assert.deepEqual(stages.map(function titleOf(stage) { return stage.title; }), ["Apprentice 70 → 75", "Journeyman 75 → 80"]);
  const shown = summaryOf(saved, stages);
  assert.equal(shown?.title, "Tailoring 70 → 80");
  assert.equal(shown?.total, 100);
  assert.deepEqual(otherPlanTotalsOf(saved, 70, character), planTotals(saved, 70, character));
  assert.match(madeText(shown, 70), / · your skill 70$/);
});
