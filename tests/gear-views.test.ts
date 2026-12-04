import test from "node:test";
import assert from "node:assert/strict";
import { resetPlanner } from "./helpers/realm.ts";
import { candidateOf, questieDetails, questieItem, sampleItem, slotOf, tsmPrices } from "./helpers/fixtures.ts";
import { itemWithSuffix } from "../web/src/scoring.ts";
import { resetSourceCaches } from "../web/src/sources.ts";
import { state } from "../web/src/state.ts";
import { characterHeader, selectedCharacterHeader } from "../web/src/ui/character-header.ts";
import { gearPlanView, togglePick } from "../web/src/ui/gear-plan.ts";
import type { PlanEntry, PlanKind } from "../web/src/ui/gear-plan.ts";
import { itemIconUrl } from "../web/src/ui/item-icon.ts";
import { displayedCopper, exactMoneyText, exactMoneyTitle, moneyCoins } from "../web/src/ui/money-amount.ts";
import { notInterestedEntries } from "../web/src/ui/not-interested.ts";
import { equippedSlotTooltip, firstPickedItem, slotAriaLabel, slotBadgeText, slotGhostItem, slotHref, slotUpgradeTooltip } from "../web/src/ui/paper-doll-slot.ts";
import { entryPriceLabel, entryQuest, entrySourceLine, entryUnknownText, planEntryClassName } from "../web/src/ui/plan-entry.ts";
import { playControlsView } from "../web/src/ui/play-controls.ts";
import { goldShortWarning, moreSourcesText, optionDungeonSkippers, optionOffPathNote, optionPickButton, optionPrices, optionRowClass, shownSourceRows, suffixNameOf } from "../web/src/ui/upgrade-option.ts";
import type { Item, ItemSource, UpgradeOptions } from "../web/src/types.ts";

const ICONS = "https://render.worldofwarcraft.com/forever-eu/icons/56/";

function optionsWithBest(slotKey: string, item: Item): UpgradeOptions {
  return { slotDefinition: slotOf(slotKey), best: candidateOf(item), quicker: null, onTheWay: null, priority: 0 };
}

function planEntryOf(kind: PlanKind, fields?: Partial<PlanEntry>): PlanEntry {
  return Object.assign({ key: "entry", slotKey: "HEAD", slotLabel: "Head", item: sampleItem({}), kind: kind, source: null, price: null, offPathNote: "" }, fields);
}

function dropSource(npc: string): ItemSource {
  return { type: "drop", npcId: 1, npc: npc, zone: "Tanaris" };
}

test("the gear plan shows nothing until the selected character has a save", function gearPlanNeedsSave() {
  resetPlanner([]);
  state.snapshots = {};
  assert.equal(gearPlanView(), null);
});

test("an empty gear plan says so and offers the best upgrades only when there are some", function emptyGearPlan() {
  const helm = sampleItem({ id: 30, name: "Best Helm" });
  resetPlanner([helm]);
  state.upgradeOptions = [];
  const view = gearPlanView();
  assert.ok(view);
  assert.equal(view.isEmpty, true);
  assert.equal(view.hasPicks, false);
  assert.equal(view.hasUpgrades, false);
  assert.equal(view.cost, null);
  assert.deepEqual(view.groups, []);
  state.upgradeOptions = [optionsWithBest("HEAD", helm)];
  assert.equal(gearPlanView()?.hasUpgrades, true);
});

test("the gear plan puts Craft all only under the craft group, adds up the cost and compares it with your gold", function gearPlanGroups() {
  const bracers = sampleItem({ id: 14, name: "Crafted Bracers", slot: "WRIST", sources: [{ type: "craft", profession: "Leatherworking", recipeId: 1, reagents: [] }] });
  const gloves = sampleItem({ id: 13, name: "Vendor Gloves", slot: "HAND", sources: [{ type: "vendor", npcId: 6, npc: "Trader", zone: "Tanaris", price: 5000 }] });
  const { character, snapshot } = resetPlanner([bracers, gloves]);
  state.tsm = tsmPrices({});
  snapshot.money = 3000;
  togglePick("WRIST", bracers);
  togglePick("HANDS", gloves);
  const view = gearPlanView();
  assert.ok(view);
  assert.equal(view.snapshot, state.snapshots[character.slug]);
  assert.equal(view.isEmpty, false);
  assert.equal(view.hasPicks, true);
  assert.deepEqual(view.groups.map(function brief(group) { return [group.title, group.showsCraftAll, group.craftAll, group.entries.length]; }), [["Craft", true, "crafting.html#items=14:1", 1], ["Tanaris", false, "crafting.html#items=14:1", 1]]);
  assert.deepEqual(view.cost, { total: 5000, money: 3000, isShort: true, moneyClass: "verdict-bad" });
});

test("the play controls show nothing until the selected character has a save", function playControlsNeedSave() {
  resetPlanner([]);
  state.snapshots = {};
  assert.equal(playControlsView(), null);
});

test("the play controls show your gold, your gold limit and a spec choice only when there are two specs", function playControls() {
  const { character, snapshot } = resetPlanner([]);
  snapshot.money = 12345;
  character.maxGoldPerUpgrade = 25;
  const view = playControlsView();
  assert.ok(view);
  assert.equal(view.money, 12345);
  assert.equal(view.goldLimit, "25");
  assert.equal(view.spec.label, "Feral (cat)");
  assert.equal(view.gearFor, null);
  assert.deepEqual(view.feralForm?.choices.map(function valueOf(choice) { return choice.value; }), ["cat", "bear"]);
  assert.equal(view.playstyle.choices.length > 0, true);
  delete snapshot.money;
  character.maxGoldPerUpgrade = null;
  snapshot.talentSpecs = ["druid-feral-cat", "druid-restoration"];
  const twoSpecs = playControlsView();
  assert.ok(twoSpecs);
  assert.equal(twoSpecs.money, null);
  assert.equal(twoSpecs.goldLimit, "");
  assert.deepEqual(twoSpecs.gearFor?.choices.map(function valueOf(choice) { return choice.value; }), ["main", "off"]);
});

test("the character header is the selected character's, and missing until it has a save", function headerOfSelected() {
  const { character, snapshot } = resetPlanner([]);
  const header = selectedCharacterHeader();
  assert.ok(header);
  assert.equal(header.name, "Test Hero");
  assert.deepEqual(header, characterHeader(character, snapshot));
  state.snapshots = {};
  assert.equal(selectedCharacterHeader(), null);
});

test("not interested lists skipped dungeons, then hidden items, and each one can be brought back", function hiddenEntriesList() {
  const helm = sampleItem({ id: 100, name: "Big Helm" });
  const { character } = resetPlanner([helm], { skippedDungeons: ["Zul'Farrak"], hiddenItemIds: [100, 999] });
  const entries = notInterestedEntries();
  assert.deepEqual(entries.map(function brief(entry) { return [entry.key, entry.label, entry.item && entry.item.name]; }), [
    ["dungeon-Zul'Farrak", "Zul'Farrak (dungeon)", null],
    ["item-100", "Item 100", "Big Helm"],
    ["item-999", "Item 999", null]
  ]);
  entries[1].restore();
  assert.deepEqual(character.hiddenItemIds, [999]);
  entries[0].restore();
  assert.deepEqual(character.skippedDungeons, []);
});

test("not interested is empty without a selected character", function hiddenEntriesWithoutCharacter() {
  resetPlanner([], { hiddenItemIds: [5] });
  state.settings.selectedCharacterSlug = "nobody";
  assert.deepEqual(notInterestedEntries(), []);
});

test("an item icon falls back to the question mark once its own icon failed to load", function iconFallback() {
  const axe = sampleItem({ iconName: "inv_axe_02" });
  assert.equal(itemIconUrl(axe, ""), ICONS + "inv_axe_02.jpg");
  assert.equal(itemIconUrl(axe, ICONS + "inv_axe_02.jpg"), ICONS + "134400.jpg");
  assert.equal(itemIconUrl(axe, ICONS + "other.jpg"), ICONS + "inv_axe_02.jpg");
});

test("money is shown exact, or rounded when short", function shownMoney() {
  assert.equal(displayedCopper(1234.4, false), 1234);
  assert.equal(displayedCopper(1234.4, undefined), 1234);
  assert.equal(displayedCopper(1234567, true), 1230000);
  assert.equal(displayedCopper(-1234567, true), -1230000);
});

test("money shows its nonzero coins, and a lone copper coin for nothing", function moneyCoinParts() {
  assert.deepEqual(moneyCoins(1230000), [{ coin: "gold", value: 123, classes: "coin coin-gold" }]);
  assert.deepEqual(moneyCoins(-10005), [{ coin: "gold", value: 1, classes: "coin coin-gold" }, { coin: "copper", value: 5, classes: "coin coin-copper" }]);
  assert.deepEqual(moneyCoins(12345), [{ coin: "gold", value: 1, classes: "coin coin-gold" }, { coin: "silver", value: 23, classes: "coin coin-silver" }, { coin: "copper", value: 45, classes: "coin coin-copper" }]);
  assert.deepEqual(moneyCoins(0), [{ coin: "copper", value: 0, classes: "coin coin-copper" }]);
});

test("money reads out exactly, and a rounded amount shows the exact one on hover", function exactMoney() {
  assert.equal(exactMoneyText(-12345.4), "minus 1g 23s 45c");
  assert.equal(exactMoneyText(0), "0c");
  assert.equal(exactMoneyTitle(1234567, true), "123g 45s 67c");
  assert.equal(exactMoneyTitle(1234567, false), undefined);
  assert.equal(exactMoneyTitle(1230000, true), undefined);
});

test("a plan entry shows quest steps for a quest and a source line for owned, drop and vendor picks", function planEntrySources() {
  const quest: ItemSource = { type: "quest", questId: 100, quest: "Desert Quest", zone: "Tanaris" };
  assert.deepEqual(entryQuest(planEntryOf("quest", { source: quest })), { questId: 100, name: "Desert Quest" });
  assert.equal(entryQuest(planEntryOf("quest")), null);
  assert.equal(entryQuest(planEntryOf("drop", { source: dropSource("Raptor") })), null);
  const drop = dropSource("Raptor");
  assert.equal(entrySourceLine(planEntryOf("drop", { source: drop })), drop);
  assert.equal(entrySourceLine(planEntryOf("owned", { source: drop })), drop);
  assert.equal(entrySourceLine(planEntryOf("vendor", { source: drop })), drop);
  assert.equal(entrySourceLine(planEntryOf("quest", { source: quest })), null);
  assert.equal(entrySourceLine(planEntryOf("craft", { source: drop })), null);
});

test("a plan entry labels its price by where you buy it, and says when there is no price or way", function planEntryPrices() {
  assert.equal(entryPriceLabel(planEntryOf("auction")), "Auction house: ");
  assert.equal(entryPriceLabel(planEntryOf("craft")), "Craft it, materials about ");
  assert.equal(entryPriceLabel(planEntryOf("vendor")), "Price: ");
  assert.equal(entryPriceLabel(planEntryOf("quest")), "");
  assert.equal(entryUnknownText(planEntryOf("craft")), "Craft it (material prices unknown)");
  assert.equal(entryUnknownText(planEntryOf("craft", { price: 500 })), "");
  assert.equal(entryUnknownText(planEntryOf("unknown")), "No known way to get it right now");
  assert.equal(entryUnknownText(planEntryOf("auction")), "");
});

test("a plan entry you can't reach is marked", function planEntryClasses() {
  assert.equal(planEntryClassName(planEntryOf("drop")), "plan-entry");
  assert.equal(planEntryClassName(planEntryOf("drop", { offPathNote: "Not on your path" })), "plan-entry plan-entry-off-path");
});

test("a doll slot's equipped tooltip shows the item, or the slot as empty", function equippedTooltip() {
  const helm = sampleItem({ id: 40, name: "Worn Helm" });
  const { snapshot } = resetPlanner([helm]);
  const head = slotOf("HEAD");
  assert.deepEqual(equippedSlotTooltip(head, snapshot, null), { title: head.label, titleClass: "", subtitle: "Empty", lines: [] });
  const tooltip = equippedSlotTooltip(head, snapshot, helm);
  assert.equal(tooltip.title, "Worn Helm");
  assert.equal(tooltip.subtitle, head.label + " · Leather");
});

test("a doll slot compares with your first pick, else with the best upgrade", function slotPickAndUpgrade() {
  const helm = sampleItem({ id: 41, name: "Picked Helm" });
  const otherHelm = sampleItem({ id: 42, name: "Second Helm" });
  const bestHelm = sampleItem({ id: 43, name: "Best Helm" });
  const { character, snapshot } = resetPlanner([helm, otherHelm, bestHelm]);
  const head = slotOf("HEAD");
  const options = optionsWithBest("HEAD", bestHelm);
  assert.equal(firstPickedItem(character, "HEAD"), null);
  assert.equal(slotUpgradeTooltip(head, snapshot, character, null, null), null);
  const best = slotUpgradeTooltip(head, snapshot, character, null, options);
  assert.equal(best?.label, "Best upgrade");
  assert.equal(best?.tooltip.title, "Best Helm");
  togglePick("HEAD", helm);
  togglePick("HEAD", otherHelm);
  const picked = firstPickedItem(character, "HEAD");
  assert.equal(picked?.name, "Picked Helm");
  const inPlan = slotUpgradeTooltip(head, snapshot, character, picked, options);
  assert.equal(inPlan?.label, "In your plan");
  assert.equal(inPlan?.tooltip.title, "Picked Helm");
});

test("an empty doll slot shows its pick, else its best upgrade, faded", function ghostItems() {
  const worn = sampleItem({ id: 44, name: "Worn Helm" });
  const picked = sampleItem({ id: 45, name: "Picked Helm" });
  const best = sampleItem({ id: 46, name: "Best Helm" });
  resetPlanner([worn, picked, best]);
  const options = optionsWithBest("HEAD", best);
  assert.equal(slotGhostItem(worn, picked, options), null);
  assert.equal(slotGhostItem(null, picked, options), picked);
  assert.equal(slotGhostItem(null, null, options), best);
  assert.equal(slotGhostItem(null, null, null), null);
});

test("a doll slot badges only a gain, and links to its upgrades when it has an upgrade or a pick", function slotBadgeAndLink() {
  const best = sampleItem({ id: 47, name: "Best Helm" });
  const { character } = resetPlanner([best]);
  const options = optionsWithBest("HEAD", best);
  assert.equal(slotBadgeText(null, character), "");
  assert.equal(slotBadgeText(options, character), "");
  assert.equal(slotHref("HEAD", null, null), undefined);
  assert.equal(slotHref("HEAD", options, null), "#upgrade-HEAD");
  assert.equal(slotHref("HEAD", null, best), "#upgrade-HEAD");
});

test("a doll slot's label says what you wear, the best gain and your pick", function slotLabels() {
  const worn = sampleItem({ id: 48, name: "Worn Helm" });
  const picked = sampleItem({ id: 49, name: "Picked Helm" });
  assert.equal(slotAriaLabel("Head", null, "", null), "Head: empty");
  assert.equal(slotAriaLabel("Head", worn, "+10%", null), "Head: Worn Helm. Best upgrade +10%");
  assert.equal(slotAriaLabel("Head", worn, "+10%", picked), "Head: Worn Helm. Best upgrade +10%. In your plan: Picked Helm");
});

test("only a pick you can't reach says why", function offPathNotes() {
  const helm = sampleItem({ id: 50, name: "Lost Helm" });
  const { character, snapshot } = resetPlanner([helm]);
  assert.equal(optionOffPathNote("best", helm, snapshot, character), "");
  assert.equal(optionOffPathNote("offPath", helm, snapshot, character), "Not on your path");
});

test("a random-suffix upgrade names its suffix", function suffixNames() {
  const cloak = sampleItem({ id: 51, name: "Wild Cloak", slot: "CLOAK" });
  assert.equal(suffixNameOf(cloak), "");
  assert.equal(suffixNameOf(itemWithSuffix(cloak, { name: "of the Tiger", bonusId: 1, stats: { AGILITY: 3 } })), "of the Tiger");
});

test("an upgrade shows two sources and counts the rest", function sourceRows() {
  const sources = [dropSource("First"), dropSource("Second"), dropSource("Third")];
  assert.deepEqual(shownSourceRows(sources), [{ key: 0, source: sources[0] }, { key: 1, source: sources[1] }]);
  assert.equal(moreSourcesText(sources), "+1 more");
  assert.equal(moreSourcesText(sources.slice(0, 2)), "");
});

test("an upgrade's prices are per unit of the active spec", function optionPriceList() {
  const legs = sampleItem({ id: 114, name: "Market Legs", slot: "LEGS" });
  const { character, snapshot } = resetPlanner([legs]);
  state.tsm = tsmPrices({ prices: { 114: { marketValue: 50000 } } });
  const prices = optionPrices(candidateOf(legs, { gain: 10 }), [], snapshot, character);
  assert.deepEqual(prices.map(function brief(price) { return [price.label, price.copper, price.title]; }), [["AH", 50000, "About 50s per attack power"]]);
});

test("an upgrade that costs more than your gold says how much you have", function goldShortWarnings() {
  const ring = sampleItem({ id: 7552, name: "Falcon's Hook", slot: "FINGER" });
  const { character, snapshot } = resetPlanner([ring]);
  state.tsm = tsmPrices({ prices: { 7552: { marketValue: 5581, minBuyout: 9000, numAuctions: 18 } } });
  resetSourceCaches();
  assert.equal(goldShortWarning(ring, snapshot, character), "");
  snapshot.money = 8000;
  resetSourceCaches();
  assert.equal(goldShortWarning(ring, snapshot, character), "More than the 80s you have");
});

test("an upgrade row is marked off path before picked, and its button removes, shows the tick or adds", function rowStates() {
  const mace = sampleItem({ id: 52, name: "Taran Icebreaker" });
  assert.equal(optionRowClass("offPath", true), "upgrade-option is-off-path");
  assert.equal(optionRowClass("best", true), "upgrade-option is-picked");
  assert.equal(optionRowClass("quicker", false), "upgrade-option");
  assert.deepEqual(optionPickButton("offPath", true, mace), { icon: "remove", label: "Remove Taran Icebreaker from your plan" });
  assert.deepEqual(optionPickButton("best", true, mace), { icon: "check", label: "Taran Icebreaker is in your plan" });
  assert.deepEqual(optionPickButton("onTheWay", false, mace), { icon: "plus", label: "Add Taran Icebreaker to your plan" });
});

test("an upgrade offers to skip each dungeon whose skipping would change something, and skipping it is remembered", function dungeonSkippers() {
  const ring = sampleItem({ id: 170, name: "Jeweled Ring", slot: "FINGER", itemSubclass: "Miscellaneous", binding: "", stats: { AGILITY: 6 } });
  const { character, snapshot } = resetPlanner([ring]);
  snapshot.faction = "Horde";
  state.questie = questieDetails({ items: { 170: questieItem([{ type: "drop", npcId: 1763, npc: "Gilnid", zone: "The Deadmines" }]) } });
  const skippers = optionDungeonSkippers(ring, snapshot, character);
  assert.deepEqual(skippers.map(function brief(skipper) { return [skipper.name, skipper.label]; }), [["The Deadmines", "Skip The Deadmines"]]);
  skippers[0].skip();
  assert.deepEqual(character.skippedDungeons, ["The Deadmines"]);
});
