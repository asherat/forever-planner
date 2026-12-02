import test from "node:test";
import assert from "node:assert/strict";
import { planner, resetPlanner } from "./helpers/realm.mjs";

const LOOKAHEAD_LEVELS = 3;

function sampleItem(overrides) {
  return Object.assign({
    id: 1, name: "Sample", quality: "UNCOMMON", slot: "HEAD", itemClass: "Armor", itemSubclass: "Leather",
    itemLevel: 40, requiredLevel: 40, usableLevel: 40, armor: 0, stats: {}, effects: []
  }, overrides);
}

function loadPlanner(items, characterOverrides) {
  return Object.assign({ context: planner }, resetPlanner(items, characterOverrides));
}

function tsmPrice(marketValue, minBuyout, numAuctions) {
  return { marketValue: marketValue, minBuyout: minBuyout, numAuctions: numAuctions };
}

test("weapon damage counts for the slot the weapon goes in", () => {
  const { context, character } = loadPlanner();
  const weights = { MAIN_HAND_DPS: 10, OFF_HAND_DPS: 2, RANGED_DPS: 5 };
  const sword = sampleItem({ slot: "WEAPON", weapon: { damagePerSecond: 10 } });
  const bow = sampleItem({ slot: "RANGED", weapon: { damagePerSecond: 10 } });
  assert.equal(context.itemScore(sword, weights, "MAIN_HAND"), 100);
  assert.equal(context.itemScore(sword, weights, "OFF_HAND"), 20);
  assert.equal(context.itemScore(bow, weights, "RANGED"), 50);
});

test("plain attack power on an item counts as ranged attack power too", () => {
  const { context, character } = loadPlanner();
  const weights = { RANGED_ATTACK_POWER: 1, AGILITY: 2 };
  assert.equal(context.itemScore(sampleItem({ stats: { ATTACK_POWER: 20 } }), weights, "HEAD"), 20);
  assert.equal(context.itemScore(sampleItem({ stats: { ATTACK_POWER: 20, RANGED_ATTACK_POWER: 20 } }), weights, "HEAD"), 20);
  assert.equal(context.itemScore(sampleItem({ stats: { ATTACK_POWER: 20 } }), { AGILITY: 2 }, "HEAD"), 0);
});

test("a random-suffix item is scored as its best suffix", () => {
  const { context, character } = loadPlanner();
  const helmet = sampleItem({
    randomSuffixes: [
      { bonusId: 1, name: "of the Owl", stats: { INTELLECT: 13, SPIRIT: 13 } },
      { bonusId: 2, name: "of the Tiger", stats: { AGILITY: 13, STRENGTH: 13 } }
    ]
  });
  const best = context.bestSuffixVariant(helmet, { AGILITY: 2, STRENGTH: 2 }, "HEAD");
  assert.equal(best.name, "Sample of the Tiger");
  assert.equal(best.suffix.bonusId, 2);
});

test("questing halves hit, and a PvP realm keeps stamina worth something", () => {
  const { context, character, snapshot } = loadPlanner(null, { playstyle: "questing" });
  const cat = context.GAME_RULES.specPresets["feral-cat"].weights;
  assert.equal(context.characterWeights(character, snapshot).HIT_RATING, cat.HIT_RATING * 0.5);
  snapshot.ruleset = "PvP";
  const stamina = context.characterWeights(character, snapshot).STAMINA;
  assert.ok(Math.abs(stamina - cat.AGILITY * 0.6) < 0.001);
});

test("druids can't use plate, and anyone can wear rings", () => {
  const { context, character, snapshot } = loadPlanner();
  assert.equal(context.canUseItem(sampleItem({ itemSubclass: "Plate" }), snapshot, context.state), false);
  assert.equal(context.canUseItem(sampleItem({ itemSubclass: "Leather" }), snapshot, context.state), true);
  assert.equal(context.canUseItem(sampleItem({ slot: "FINGER", itemSubclass: "Miscellaneous" }), snapshot, context.state), true);
});

test("the gold limit ignores AH prices when nothing is listed", () => {
  const vendorItem = sampleItem({ id: 7, vendorPrice: 500000 });
  const { context, character, snapshot, state } = loadPlanner([vendorItem], { maxGoldPerUpgrade: 20 });
  state.tsm = { prices: { 7: tsmPrice(150000, 0, 0) } };
  state.questie = { items: { 7: { sources: [{ type: "vendor", npc: "Trader", friendlyTo: "AH" }], quests: [], vendorFaction: null } } };
  assert.equal(context.cheapestCost(vendorItem, snapshot, character, context.state), 500000);
  assert.equal(context.isWithinGoldLimit(context.cheapestCost(vendorItem, snapshot, character, context.state), character), false);
});

test("a listed item costs its cheapest listing, not its usual price", () => {
  const blade = sampleItem({ id: 8 });
  const { context, character, snapshot, state } = loadPlanner([blade]);
  state.tsm = { prices: { 8: tsmPrice(26700, 31000, 4) } };
  assert.equal(context.cheapestCost(blade, snapshot, character, context.state), 31000);
});

test("a vendor item without a known price is not a quick option under a gold limit", () => {
  const { context, character, snapshot } = loadPlanner([], { maxGoldPerUpgrade: 20 });
  assert.equal(context.isEasySource({ type: "vendor" }, snapshot, character), false);
  context.selectedCharacter().maxGoldPerUpgrade = null;
  assert.equal(context.isEasySource({ type: "vendor" }, snapshot, character), true);
});

test("random-suffix items are never bought on the AH", () => {
  const maul = sampleItem({ id: 9 });
  const { context, character, snapshot, state } = loadPlanner([maul]);
  state.tsm = { prices: { 9: tsmPrice(26700, 26000, 4) } };
  const tiger = context.itemWithSuffix(maul, { bonusId: 1, name: "of the Tiger", stats: {} });
  assert.equal(context.isBuyableOnAuctionHouse(maul, character, context.state), true);
  assert.equal(context.isBuyableOnAuctionHouse(tiger, character, context.state), false);
  assert.equal(context.cheapestCost(tiger, snapshot, character, context.state), null);
});

test("trash drops and containers don't count, boss drops do", () => {
  const trash = sampleItem({ id: 20 });
  const boss = sampleItem({ id: 21 });
  const chest = sampleItem({ id: 22 });
  const { context, character, snapshot, state } = loadPlanner([trash, boss, chest]);
  const trashDrops = [1, 2, 3].map(function trashMob(id) { return { type: "drop", npcId: id, npc: "Brute", zone: "Tanaris" }; });
  trashDrops.push({ type: "more-drops", count: 5 });
  state.questie = { items: {
    20: { sources: trashDrops, quests: [], vendorFaction: null },
    21: { sources: [{ type: "drop", npcId: 9, npc: "Boss", zone: "Zul'Farrak" }], quests: [], vendorFaction: null },
    22: { sources: [{ type: "object", name: "Solid Chest", zone: "Tanaris" }], quests: [], vendorFaction: null }
  } };
  assert.equal(context.hasKnownSource(trash, snapshot, character, context.state), false);
  assert.equal(context.hasKnownSource(boss, snapshot, character, context.state), true);
  assert.equal(context.hasKnownSource(chest, snapshot, character, context.state), false);
});

test("a skipped dungeon's drops stop counting", () => {
  const item = sampleItem({ id: 30 });
  const { context, snapshot, character, state } = loadPlanner([item]);
  state.questie = { items: { 30: { sources: [{ type: "drop", npcId: 9, npc: "Boss", zone: "Zul'Farrak" }], quests: [], vendorFaction: null } } };
  assert.equal(context.hasKnownSource(item, snapshot, character, context.state), true);
  character.skippedDungeons = ["Zul'Farrak"];
  assert.equal(context.hasKnownSource(item, snapshot, character, context.state), false);
  assert.ok(context.itemDungeons(item, snapshot, character, context.state).has("Zul'Farrak"));
});

test("on a route, a quest reward counts from the quest's level", () => {
  const item = sampleItem({ id: 40, usableLevel: 40, sources: [{ type: "quest", questId: 500, quest: "Late Quest", zone: "Tanaris", level: 48 }] });
  const { context, character, snapshot } = loadPlanner([item]);
  character.route = { startLevel: 43, legs: [{ zone: "Tanaris", toLevel: 50 }] };
  const availability = context.routeAvailability(item, snapshot, character, context.state);
  assert.equal(availability.level, 48);
  assert.equal(availability.leg.zone, "Tanaris");
});

test("an elite quest counts from its required level, since you can group up for it", () => {
  const chest = sampleItem({ id: 42, slot: "CHEST", usableLevel: 40, sources: [{ type: "quest", questId: 793, quest: "Broken Alliances", zone: "Badlands" }] });
  const { context, character, snapshot, state } = loadPlanner([chest]);
  state.questie = { items: { 42: { sources: [], quests: [{ id: 793, name: "Broken Alliances", requiredLevel: 40, questLevel: 50, zone: "Badlands", faction: "HORDE", classes: 0 }], vendorFaction: null } } };
  character.route = { startLevel: 38, legs: [{ zone: "Badlands", toLevel: 45 }] };
  assert.equal(context.routeAvailability(chest, snapshot, character, context.state), null);
  globalThis.FOREVER_ELITE_QUEST_IDS = [793];
  context.resetSourceCaches();
  const availability = context.routeAvailability(chest, snapshot, character, context.state);
  assert.equal(availability.level, 40);
  assert.equal(availability.leg.zone, "Badlands");
  const source = context.obtainableSources(chest, snapshot, character, context.state)[0];
  assert.equal(source.elite, true);
  assert.equal(source.questLevel, 50);
});

test("a quest reward with no level requirement is usable from the level the quest can be picked up", () => {
  const chest = sampleItem({ id: 43, slot: "CHEST", itemLevel: 57, usableLevel: 52, levelEstimated: true });
  const { context, character, snapshot, state } = loadPlanner([chest]);
  state.questie = { items: { 43: { sources: [], quests: [{ id: 794, name: "Hard Quest", requiredLevel: 40, questLevel: 50, zone: "Badlands", faction: null, classes: 0 }], vendorFaction: null } } };
  context.resetSourceCaches();
  assert.equal(context.itemUsableLevel(chest, snapshot, context.state), 40);
  assert.equal(context.earliestSourceLevel(chest, snapshot, character, context.state), 50);
});

test("a zone visited twice counts on its later visit too", () => {
  const item = sampleItem({ id: 41, usableLevel: 50, sources: [{ type: "quest", questId: 501, quest: "Return", zone: "Tanaris" }] });
  const { context, character, snapshot } = loadPlanner([item]);
  character.route = { startLevel: 43, legs: [{ zone: "Tanaris", toLevel: 45 }, { zone: "Feralas", toLevel: 48 }, { zone: "Tanaris", toLevel: 52 }] };
  const availability = context.routeAvailability(item, snapshot, character, context.state);
  assert.notEqual(availability, null);
  assert.equal(availability.leg.fromLevel, 48);
});

test("a vendor's faction doesn't hide an item that also drops", () => {
  const item = sampleItem({ id: 50 });
  const { context, character, state } = loadPlanner([item]);
  state.questie = { items: { 50: { sources: [{ type: "vendor", npc: "Quartermaster", friendlyTo: "A" }, { type: "drop", npcId: 9, npc: "Boss", zone: "Zul'Farrak" }], quests: [], vendorFaction: "ALLIANCE" } } };
  assert.equal(context.itemFaction(item, context.state), null);
  state.questie.items[50].sources.pop();
  assert.equal(context.itemFaction(item, context.state), "ALLIANCE");
});

test("a battleground reward needs the standing the game asks for, with the faction of the vendor on your side", async () => {
  const item = sampleItem({ id: 19590, name: "Forest Stalker's Bracers", slot: "WRIST" });
  const { context, character, snapshot, state } = loadPlanner([item]);
  globalThis.FOREVER_VENDOR_REPUTATIONS = { items: { 19590: 7 }, templates: { 1514: [890, "Silverwing Sentinels"], 1515: [889, "Warsong Outriders"] } };
  state.questie = { items: { 19590: { sources: [{ type: "vendor", npc: "Illiyana Moonblaze", friendlyTo: "A", factionTemplate: 1514 }, { type: "vendor", npc: "Kelm Hargunth", friendlyTo: "H", factionTemplate: 1515 }], quests: [] } } };
  snapshot.factionType = "HORDE";
  snapshot.reputations = { 889: 3 };
  assert.equal(context.isReputationWithinReach(item, snapshot, context.state), false);
  assert.equal(context.reputationRequirementText(item, snapshot, context.state), "Requires Warsong Outriders - Exalted (you're Neutral)");
  const wrist = context.slotDefinitionByKey("WRIST");
  assert.equal(context.offPathCandidates(wrist, snapshot, character, [item], context.state)[0].item.name, "Forest Stalker's Bracers");
  const { missingReputationText, offPathText } = await import("../web/src/ui/upgrade-card.ts");
  assert.equal(offPathText(item, snapshot, character), "Requires Warsong Outriders - Exalted (you're Neutral)");
  assert.equal(missingReputationText(item, snapshot, offPathText(item, snapshot, character)), "");
  assert.equal(missingReputationText(item, snapshot, ""), "Requires Warsong Outriders - Exalted (you're Neutral)");
  snapshot.reputations = { 889: 6 };
  assert.equal(context.isReputationWithinReach(item, snapshot, context.state), true);
  assert.equal(context.meetsReputation(item, snapshot, context.state), false);
  snapshot.factionType = "ALLIANCE";
  snapshot.reputations = { 890: 7 };
  assert.equal(context.meetsReputation(item, snapshot, context.state), true);
  assert.equal(context.reputationRequirementText(item, snapshot, context.state), "Requires Silverwing Sentinels - Exalted (you have it)");
  globalThis.FOREVER_VENDOR_REPUTATIONS = undefined;
});

test("imported settings get a sane lookahead and gold limit", () => {
  const { context, character } = loadPlanner();
  const settings = context.validatedSettings({
    lookaheadLevels: "99",
    characters: [{ slug: "a", displayName: "A", maxGoldPerUpgrade: "lots" }]
  });
  assert.equal(settings.lookaheadLevels, 10);
  assert.equal(settings.characters[0].maxGoldPerUpgrade, null);
  assert.deepEqual(Array.from(settings.characters[0].skippedDungeons), []);
  assert.equal(context.clampedLookahead("-3"), 3);
});

test("the quicker option prefers an easy source you can use now", () => {
  const { context, character, snapshot } = loadPlanner();
  const dropBest = { item: sampleItem({ id: 60, name: "Boss Helm" }), availableLevel: 43, routeLeg: null, gain: 30 };
  const questHelm = { item: sampleItem({ id: 61, name: "Quest Helm", sources: [{ type: "quest", questId: 700, quest: "Helm Quest", zone: "Tanaris" }] }), availableLevel: 43, routeLeg: null, gain: 10 };
  assert.equal(context.quickerOption(dropBest, [dropBest, questHelm], snapshot, character, context.state).item.name, "Quest Helm");
  assert.equal(context.quickerOption(questHelm, [questHelm, dropBest], snapshot, character, context.state), null);
});

test("one quest reward can't fill both ring slots", () => {
  const bigRing = sampleItem({ id: 70, name: "Big Ring", slot: "FINGER", itemSubclass: "Miscellaneous", stats: { AGILITY: 10 }, sources: [{ type: "quest", questId: 900, quest: "Ring Quest", zone: "Tanaris" }] });
  const smallRing = sampleItem({ id: 71, name: "Small Ring", slot: "FINGER", itemSubclass: "Miscellaneous", stats: { AGILITY: 5 }, sources: [{ type: "quest", questId: 901, quest: "Other Quest", zone: "Tanaris" }] });
  const { context, character, snapshot } = loadPlanner([bigRing, smallRing]);
  const group = context.pairedUpgradeOptions(context.slotDefinitionByKey("FINGER_1"), snapshot, context.selectedCharacter(), LOOKAHEAD_LEVELS, context.state);
  const bests = group.parts.map(function bestName(part) { return part.best.item.name; });
  assert.deepEqual(bests, ["Big Ring", "Small Ring"]);
});

test("an item you can only buy says so instead of listing chance drops and chests", async () => {
  const { auctionOnlyText } = await import("../web/src/ui/upgrade-card.ts");
  const ring = sampleItem({ id: 7552, name: "Falcon's Hook", slot: "FINGER" });
  const { character, snapshot, state } = loadPlanner([ring]);
  state.questie = { items: { 7552: { sources: [{ type: "world-drop", count: 144 }, { type: "object", name: "Solid Chest", zone: "Stranglethorn Vale" }], quests: [] } } };
  assert.equal(auctionOnlyText(ring, snapshot, character), "");
  state.tsm = { prices: { 7552: tsmPrice(5581, 9000, 18) } };
  planner.resetSourceCaches();
  assert.equal(auctionOnlyText(ring, snapshot, character), "Buy it on the auction house (18 listed)");
  state.questie.items[7552].sources.push({ type: "quest", questId: 900, quest: "Ring Quest", zone: "Stranglethorn Vale" });
  planner.resetSourceCaches();
  assert.equal(auctionOnlyText(ring, snapshot, character), "");
});

test("a card says when even the cheapest way to get an item costs more than the character's gold", async () => {
  const { goldShortOf } = await import("../web/src/ui/upgrade-card.ts");
  const ring = sampleItem({ id: 7552, name: "Falcon's Hook", slot: "FINGER" });
  const { character, snapshot, state } = loadPlanner([ring]);
  state.tsm = { prices: { 7552: tsmPrice(5581, 9000, 18) } };
  planner.resetSourceCaches();
  assert.equal(goldShortOf(ring, snapshot, character), null);
  snapshot.money = 8000;
  planner.resetSourceCaches();
  assert.equal(goldShortOf(ring, snapshot, character), 8000);
  snapshot.money = 9000;
  assert.equal(goldShortOf(ring, snapshot, character), null);
  snapshot.money = 8000;
  state.questie = { items: { 7552: { sources: [{ type: "quest", questId: 900, quest: "Ring Quest", zone: "Stranglethorn Vale" }], quests: [] } } };
  planner.resetSourceCaches();
  assert.equal(goldShortOf(ring, snapshot, character), null);
});

test("feral only gets leather armor; resto may still use cloth, and cloaks are fine for both", () => {
  const source = [{ type: "quest", questId: 950, quest: "Mask Quest", zone: "Tanaris" }];
  const clothMask = sampleItem({ id: 80, name: "White Bandit Mask", slot: "HEAD", itemSubclass: "Cloth", stats: { AGILITY: 11, STRENGTH: 11, INTELLECT: 9 }, sources: source });
  const leatherCap = sampleItem({ id: 81, name: "Leather Cap", slot: "HEAD", itemSubclass: "Leather", stats: { AGILITY: 4, INTELLECT: 2 }, sources: [{ type: "quest", questId: 951, quest: "Cap Quest", zone: "Tanaris" }] });
  const clothCloak = sampleItem({ id: 82, name: "Agile Cloak", slot: "CLOAK", itemSubclass: "Cloth", stats: { AGILITY: 5 }, sources: [{ type: "quest", questId: 952, quest: "Cloak Quest", zone: "Tanaris" }] });
  const { context, character, snapshot } = loadPlanner([clothMask, leatherCap, clothCloak]);
  snapshot.talentSpecs = ["druid-feral-cat", "druid-restoration"];
  const head = context.slotDefinitionByKey("HEAD");
  const back = context.slotDefinitionByKey("BACK");
  const names = function candidateNames(slot) {
    return context.rankedCandidatesForSlot(slot, snapshot, character, LOOKAHEAD_LEVELS, context.state).map(function nameOf(candidate) { return candidate.item.name; });
  };
  assert.deepEqual(names(head), ["Leather Cap"]);
  assert.deepEqual(names(back), ["Agile Cloak"]);
  character.gearFor = "off";
  context.resetSourceCaches();
  assert.equal(names(head)[0], "White Bandit Mask");
  character.gearFor = "main";
  assert.equal(context.isUpgradeForAnySpec(clothMask, character, snapshot, context.state), true);
});

test("hunters wear mail only from level 40, and then only mail for armor slots", () => {
  const quest = function questSource(questId) { return [{ type: "quest", questId: questId, quest: "Quest " + questId, zone: "Stranglethorn Vale" }]; };
  const mailHelm = sampleItem({ id: 90, name: "Mail Helm", slot: "HEAD", itemSubclass: "Mail", requiredLevel: 35, usableLevel: 35, stats: { AGILITY: 12 }, sources: quest(960) });
  const leatherHelm = sampleItem({ id: 91, name: "Leather Helm", slot: "HEAD", itemSubclass: "Leather", requiredLevel: 36, usableLevel: 36, stats: { AGILITY: 8 }, sources: quest(961) });
  const { context, character, snapshot } = loadPlanner([mailHelm, leatherHelm]);
  snapshot.className = "Hunter";
  snapshot.talentSpecs = ["hunter-marksmanship"];
  snapshot.level = 38;
  assert.equal(context.itemUsableLevel(mailHelm, snapshot, context.state), 40);
  assert.equal(context.itemUsableLevel(leatherHelm, snapshot, context.state), 36);
  assert.equal(context.isLevelEstimated(mailHelm, snapshot, context.state), false);
  const head = context.slotDefinitionByKey("HEAD");
  const ranked = function rankedNames() {
    context.resetSourceCaches();
    return context.rankedCandidatesForSlot(head, snapshot, character, LOOKAHEAD_LEVELS, context.state).map(function describe(candidate) { return candidate.item.name + "@" + candidate.availableLevel; });
  };
  assert.deepEqual(ranked(), ["Mail Helm@40", "Leather Helm@36"]);
  snapshot.level = 41;
  assert.deepEqual(ranked(), ["Mail Helm@40"]);
});

test("casters and healers keep lighter armor types; warriors get plate from 40", () => {
  const intellectLeather = sampleItem({ id: 92, name: "Intellect Leather", slot: "CHEST", itemSubclass: "Leather", stats: { INTELLECT: 15, SPIRIT: 8 }, sources: [{ type: "quest", questId: 970, quest: "Robe Quest", zone: "Tanaris" }] });
  const { context, character, snapshot } = loadPlanner([intellectLeather]);
  snapshot.className = "Shaman";
  snapshot.talentSpecs = ["shaman-restoration"];
  snapshot.level = 45;
  assert.equal(context.suitsSpec(intellectLeather, "shaman-restoration", snapshot, context.state), true);
  assert.equal(context.suitsSpec(intellectLeather, "shaman-enhancement", snapshot, context.state), false);
  snapshot.className = "Warrior";
  const plate = sampleItem({ id: 93, slot: "CHEST", itemSubclass: "Plate", requiredLevel: 40, usableLevel: 40 });
  const mail = sampleItem({ id: 94, slot: "CHEST", itemSubclass: "Mail", requiredLevel: 30, usableLevel: 30 });
  snapshot.level = 38;
  assert.equal(context.bestArmorType("Warrior", 38), "Mail");
  assert.equal(context.suitsSpec(mail, "warrior-arms", snapshot, context.state), true);
  assert.equal(context.suitsSpec(plate, "warrior-arms", snapshot, context.state), true);
  snapshot.level = 40;
  assert.equal(context.suitsSpec(mail, "warrior-arms", snapshot, context.state), false);
  assert.equal(context.bestArmorType("Rogue", 60), "Leather");
});

test("slots are ordered by their biggest improvement, even if it needs a level or two", () => {
  const quest = function questSource(questId) { return [{ type: "quest", questId: questId, quest: "Quest " + questId, zone: "Stranglethorn Vale" }]; };
  const bigHelm = sampleItem({ id: 100, name: "Big Helm", slot: "HEAD", requiredLevel: 44, usableLevel: 44, stats: { AGILITY: 15 }, sources: quest(980) });
  const smallBoots = sampleItem({ id: 101, name: "Small Boots", slot: "FEET", requiredLevel: 40, usableLevel: 40, stats: { AGILITY: 9 }, sources: quest(981) });
  const { context, character, snapshot } = loadPlanner([bigHelm, smallBoots]);
  const head = context.upgradeOptions(context.slotDefinitionByKey("HEAD"), snapshot, character, context.emptyBlockList(), LOOKAHEAD_LEVELS, context.state);
  const feet = context.upgradeOptions(context.slotDefinitionByKey("FEET"), snapshot, character, context.emptyBlockList(), LOOKAHEAD_LEVELS, context.state);
  assert.equal(head.best.availableLevel > snapshot.level, true);
  assert.deepEqual([feet, head].sort(context.compareUpgradeOptions).map(function slotOf(options) { return options.slotDefinition.key; }), ["HEAD", "FEET"]);
});

test("upgrades under 2% of the whole gear's worth are not suggested", () => {
  const quest = function questSource(questId) { return [{ type: "quest", questId: questId, quest: "Quest " + questId, zone: "Stranglethorn Vale" }]; };
  const tinyLegs = sampleItem({ id: 110, name: "Tiny Legs", slot: "LEGS", stats: { AGILITY: 11 }, sources: quest(990) });
  const realLegs = sampleItem({ id: 111, name: "Real Legs", slot: "LEGS", stats: { AGILITY: 13 }, sources: quest(991) });
  const { context, character, snapshot } = loadPlanner([tinyLegs, realLegs]);
  snapshot.equipment.MAIN_HAND = sampleItem({ id: 112, slot: "TWOHWEAPON", itemClass: "Weapon", itemSubclass: "Mace", stats: { STRENGTH: 100 } });
  snapshot.equipment.LEGS = sampleItem({ id: 113, slot: "LEGS", stats: { AGILITY: 10 } });
  const weights = context.characterWeights(character, snapshot);
  const whole = context.gearScore(snapshot, weights);
  assert.equal(whole, context.itemScore(snapshot.equipment.MAIN_HAND, weights, "MAIN_HAND") + context.itemScore(snapshot.equipment.LEGS, weights, "LEGS"));
  assert.equal(context.isWorthwhileGain(whole * 0.019, snapshot, weights), false);
  assert.equal(context.isWorthwhileGain(whole * 0.021, snapshot, weights), true);
  const names = context.rankedCandidatesForSlot(context.slotDefinitionByKey("LEGS"), snapshot, character, LOOKAHEAD_LEVELS, context.state).map(function nameOf(candidate) { return candidate.item.name; });
  assert.deepEqual(names, ["Real Legs"]);
  assert.equal(context.isUpgradeForAnySpec(tinyLegs, character, snapshot, context.state), false);
});

test("an upgrade row shows its gain as a share of your gear, and its auction price with the gold per point on hover", async () => {
  const { gainView, rowPrices, slotGainBadge } = await import("../web/src/ui/upgrade-card.ts");
  const legs = sampleItem({ id: 114, name: "Real Legs", slot: "LEGS", stats: { AGILITY: 13 } });
  const { context, character, snapshot, state } = loadPlanner([legs]);
  snapshot.equipment.MAIN_HAND = sampleItem({ id: 115, slot: "TWOHWEAPON", itemClass: "Weapon", itemSubclass: "Mace", stats: { STRENGTH: 100 } });
  const weights = context.characterWeights(character, snapshot);
  const gain = Math.round(context.gearScore(snapshot, weights) * 0.104 * 10) / 10;
  const view = gainView({ item: legs, availableLevel: 40, routeLeg: null, gain: gain }, character);
  assert.equal(view.share, "+10.4%");
  assert.equal(view.amount.startsWith("+" + gain + " "), true);
  assert.equal(slotGainBadge({ item: legs, availableLevel: 40, routeLeg: null, gain: gain }, character), "+10%");
  assert.equal(slotGainBadge({ item: legs, availableLevel: 40, routeLeg: null, gain: 0 }, character), "");
  state.tsm = { prices: { 114: { marketValue: 50000 } } };
  const prices = rowPrices(legs, null, snapshot, character, 10, "attack power");
  assert.deepEqual(prices.map(function brief(price) { return [price.label, price.copper, price.title]; }), [["AH", 50000, "About 50s per attack power"]]);
});

test("a small upgrade still shows when it is free in a zone on your leveling path", () => {
  const pendant = sampleItem({ id: 120, name: "Corrupted Riverglades Pendant", slot: "NECK", itemSubclass: "Miscellaneous", requiredLevel: 36, usableLevel: 36, stats: { AGILITY: 3 }, sources: [{ type: "drop", npcId: 7, npc: "Mad Marrius", zone: "Stranglethorn Vale" }] });
  const tinyCharm = sampleItem({ id: 122, name: "Tiny Charm", slot: "NECK", itemSubclass: "Miscellaneous", requiredLevel: 36, usableLevel: 36, stats: { AGILITY: 1 }, sources: [{ type: "drop", npcId: 8, npc: "Small Rare", zone: "Stranglethorn Vale" }] });
  const { context, character, snapshot } = loadPlanner([pendant, tinyCharm]);
  snapshot.equipment.MAIN_HAND = sampleItem({ id: 121, slot: "TWOHWEAPON", itemClass: "Weapon", itemSubclass: "Mace", stats: { STRENGTH: 300 } });
  const neck = context.slotDefinitionByKey("NECK");
  const names = function candidateNames() {
    context.resetSourceCaches();
    return context.rankedCandidatesForSlot(neck, snapshot, character, LOOKAHEAD_LEVELS, context.state).map(function nameOf(candidate) { return candidate.item.name; });
  };
  assert.deepEqual(names(), []);
  character.route = { startLevel: 43, legs: [{ zone: "Stranglethorn Vale", toLevel: 45 }] };
  assert.deepEqual(names(), ["Corrupted Riverglades Pendant"]);
  assert.equal(context.isUpgradeForAnySpec(pendant, character, snapshot, context.state), true);
  assert.equal(context.isUpgradeForAnySpec(tinyCharm, character, snapshot, context.state), false);
  character.route = { startLevel: 43, legs: [{ zone: "Tanaris", toLevel: 48 }] };
  assert.deepEqual(names(), []);
});

test("a free upgrade on your leveling path shows as 'On your way' when the other picks aren't", () => {
  const pendant = sampleItem({ id: 130, name: "Path Pendant", slot: "NECK", itemSubclass: "Miscellaneous", requiredLevel: 36, usableLevel: 36, stats: { AGILITY: 3 }, sources: [{ type: "drop", npcId: 7, npc: "Mad Marrius", zone: "Stranglethorn Vale" }] });
  const bigPendant = sampleItem({ id: 131, name: "Big Pendant", slot: "NECK", itemSubclass: "Miscellaneous", requiredLevel: 40, usableLevel: 40, stats: { AGILITY: 20 }, sources: [] });
  const { context, character, snapshot, state } = loadPlanner([pendant, bigPendant]);
  state.tsm = { prices: { 131: tsmPrice(50000, 50000, 3) } };
  snapshot.equipment.MAIN_HAND = sampleItem({ id: 132, slot: "TWOHWEAPON", itemClass: "Weapon", itemSubclass: "Mace", stats: { STRENGTH: 300 } });
  character.route = { startLevel: 43, legs: [{ zone: "Stranglethorn Vale", toLevel: 45 }] };
  const neck = context.slotDefinitionByKey("NECK");
  const options = context.upgradeOptions(neck, snapshot, character, context.emptyBlockList(), LOOKAHEAD_LEVELS, context.state);
  assert.equal(options.best.item.name, "Big Pendant");
  assert.equal(options.onTheWay.item.name, "Path Pendant");
  character.route = { startLevel: null, legs: [] };
  context.resetSourceCaches();
  assert.equal(context.upgradeOptions(neck, snapshot, character, context.emptyBlockList(), LOOKAHEAD_LEVELS, context.state).onTheWay, null);
});

function inventoryCharacter(name, faction, ruleset, places) {
  return Object.assign({ name: name, faction: faction, ruleset: ruleset, bags: {}, bank: {}, mail: {}, auctions: {}, money: 0, professions: [], classKey: "DRUID" }, places);
}

test("gear in the character's own bags counts as a free source; gear on your other characters doesn't", async () => {
  const { describeSource } = await import("../web/src/ui/upgrade-card.ts");
  const bagHelm = sampleItem({ id: 140, name: "Bag Helm", slot: "HEAD", stats: { AGILITY: 20 }, sources: [] });
  const altBoots = sampleItem({ id: 141, name: "Alt Boots", slot: "FEET", binding: "ON_EQUIP", stats: { AGILITY: 20 }, sources: [] });
  const boundGloves = sampleItem({ id: 142, name: "Bound Gloves", slot: "HAND", binding: "ON_ACQUIRE", stats: { AGILITY: 20 }, sources: [] });
  const allianceBelt = sampleItem({ id: 143, name: "Alliance Belt", slot: "WAIST", stats: { AGILITY: 20 }, sources: [] });
  const { context, character, snapshot, state } = loadPlanner([bagHelm, altBoots, boundGloves, allianceBelt]);
  snapshot.faction = "Horde";
  state.inventory = { characters: {
    "Test Hero": inventoryCharacter("Test Hero", "Horde", "Normal", { bags: { 140: 1 } }),
    "Bank Alt": inventoryCharacter("Bank Alt", "Horde", "Normal", { bank: { 141: 1, 142: 1 } }),
    "Ally Twink": inventoryCharacter("Ally Twink", "Alliance", "Normal", { bags: { 143: 1 } })
  }, modifiedAt: 0, accountCount: 1 };
  const owned = function ownedSourcesOf(item) {
    return context.sourcesForCharacter(item, snapshot, character, context.state).filter(function isOwned(source) { return source.type === "owned"; });
  };
  assert.equal(describeSource(owned(bagHelm)[0]), "You have it, in your bags");
  assert.deepEqual(owned(altBoots), []);
  assert.deepEqual(owned(boundGloves), []);
  assert.deepEqual(owned(allianceBelt), []);
  assert.equal(context.cheapestCost(bagHelm, snapshot, character, context.state), 0);
  const head = context.upgradeOptions(context.slotDefinitionByKey("HEAD"), snapshot, character, context.emptyBlockList(), LOOKAHEAD_LEVELS, context.state);
  assert.equal(head.best.item.name, "Bag Helm");
  assert.equal(head.best.availableLevel, 40);
});

test("a craft's cost counts every material at market price, even ones you have", () => {
  const { context, character, snapshot, state } = loadPlanner([]);
  globalThis.FOREVER_CRAFTING_ITEMS = {};
  snapshot.faction = "Horde";
  state.tsm = { prices: { 2318: tsmPrice(100, 100, 5), 2320: tsmPrice(20, 20, 5) } };
  const craft = { type: "craft", profession: "Leatherworking", recipeId: 1, reagents: [{ id: 2318, name: "Light Leather", quantity: 6 }, { id: 2320, name: "Coarse Thread", quantity: 2 }] };
  state.inventory = { characters: { "Test Hero": inventoryCharacter("Test Hero", "Horde", "Normal", { bags: { 2318: 4 }, bank: { 2320: 5 } }) }, modifiedAt: 0, accountCount: 1 };
  assert.deepEqual(context.averageMaterialCost(craft, snapshot, character, context.state), { total: 640, missing: 0 });
});

test("a pick is off your path when no zone on it has it, but a dungeon or the auction house still counts", () => {
  const valeHelm = sampleItem({ id: 140, name: "Vale Helm", slot: "HEAD", stats: { AGILITY: 15 }, sources: [{ type: "quest", questId: 995, quest: "Vale Quest", zone: "Stranglethorn Vale" }] });
  const auctionHelm = sampleItem({ id: 141, name: "Auction Helm", slot: "HEAD", stats: { AGILITY: 12 }, sources: [] });
  const dungeonHelm = sampleItem({ id: 142, name: "Troll Helm", slot: "HEAD", stats: { AGILITY: 13 }, sources: [{ type: "drop", npcId: 9, npc: "Troll Boss", zone: "Zul'Farrak" }] });
  const { context, character, snapshot, state } = loadPlanner([valeHelm, auctionHelm, dungeonHelm]);
  function nameOf(candidate) {
    return candidate.item.name;
  }
  snapshot.level = 45;
  state.tsm = { prices: { 141: tsmPrice(5000, 5000, 2) } };
  character.route = { startLevel: 45, legs: [{ zone: "Tanaris", toLevel: 48 }] };
  const head = context.slotDefinitionByKey("HEAD");
  const offPath = context.offPathCandidates(head, snapshot, character, [valeHelm, auctionHelm, dungeonHelm], context.state);
  assert.deepEqual(offPath.map(nameOf), ["Vale Helm"]);
  assert.equal(offPath[0].gain > 0, true);
  character.route = { startLevel: null, legs: [] };
  context.resetSourceCaches();
  assert.equal(context.isOffPath(valeHelm, snapshot, character, context.state), false);
});

test("items the last game scan didn't find are left out, and nothing is without a scan", () => {
  const items = [sampleItem({ id: 1 }), sampleItem({ id: 2 }), sampleItem({ id: 3 })];
  const scan = { gameVersion: "1.60.1", gameBuild: "71139", scannedAt: "2026-12-01", notInGame: [2] };
  assert.deepEqual(planner.itemsInGame(items, scan).map(function idOf(item) { return item.id; }), [1, 3]);
  assert.equal(planner.itemsInGame(items, undefined).length, 3);
});

test("an item's sources follow a new inventory without clearing anything", () => {
  const helm = sampleItem({ id: 150, name: "Kept Helm", slot: "HEAD", sources: [] });
  const { context, character, snapshot, state } = loadPlanner([helm]);
  snapshot.faction = "Horde";
  function isOwned(source) {
    return source.type === "owned";
  }
  state.inventory = null;
  assert.equal(context.sourcesForCharacter(helm, snapshot, character, context.state).some(isOwned), false);
  state.inventory = { characters: { "Test Hero": inventoryCharacter("Test Hero", "Horde", "Normal", { bags: { 150: 1 } }) }, modifiedAt: 0, accountCount: 1 };
  assert.equal(context.sourcesForCharacter(helm, snapshot, character, context.state).some(isOwned), true);
});

test("a pick that only drops in a dungeon you skipped is marked in the plan", async () => {
  const { offPathText } = await import("../web/src/ui/upgrade-card.ts");
  const ring = sampleItem({ id: 160, name: "Jeweled Ring", slot: "FINGER", itemSubclass: "Miscellaneous", stats: { AGILITY: 6 } });
  const { context, character, snapshot, state } = loadPlanner([ring]);
  state.questie = { items: { 160: { sources: [{ type: "drop", npcId: 1763, npc: "Gilnid", zone: "The Deadmines" }], quests: [], vendorFaction: null } } };
  const finger = context.slotDefinitionByKey("FINGER_1");
  assert.deepEqual(context.offPathCandidates(finger, snapshot, character, [ring], context.state), []);
  character.skippedDungeons = ["The Deadmines"];
  assert.equal(context.offPathCandidates(finger, snapshot, character, [ring], context.state)[0].item.name, "Jeweled Ring");
  assert.equal(offPathText(ring, snapshot, character), "Only from The Deadmines, which you skipped");
});

test("a card only offers to skip a dungeon when skipping would change something", () => {
  const ring = sampleItem({ id: 170, name: "Jeweled Ring", slot: "FINGER", itemSubclass: "Miscellaneous", binding: "", stats: { AGILITY: 6 } });
  const { context, character, snapshot, state } = loadPlanner([ring]);
  snapshot.faction = "Horde";
  state.questie = { items: { 170: { sources: [{ type: "drop", npcId: 1763, npc: "Gilnid", zone: "The Deadmines" }], quests: [], vendorFaction: null } } };
  function typeOf(source) {
    return source.type;
  }
  assert.deepEqual(context.skippableDungeons(ring, snapshot, character, context.state), ["The Deadmines"]);
  state.inventory = { characters: { "Test Hero": inventoryCharacter("Test Hero", "Horde", snapshot.ruleset, { bank: { 170: 1 } }) }, modifiedAt: 0, accountCount: 1 };
  assert.deepEqual(context.skippableDungeons(ring, snapshot, character, context.state), []);
  assert.deepEqual(context.unskippedSources(ring, snapshot, character, context.state).map(typeOf), ["owned", "drop"]);
  character.skippedDungeons = ["The Deadmines"];
  assert.deepEqual(context.unskippedSources(ring, snapshot, character, context.state).map(typeOf), ["owned"]);
  state.inventory = null;
  assert.deepEqual(context.skippableDungeons(ring, snapshot, character, context.state), []);
});

test("a weapon's chance-on-hit damage counts as its damage per second, and a stat proc as its average stat", async () => {
  const { effectNote, statLabel } = await import("../web/src/ui/upgrade-card.ts");
  const sword = sampleItem({ id: 180, name: "Proc Sword", slot: "WEAPONMAINHAND", itemClass: "Weapon", itemSubclass: "Sword", weapon: { minimumDamage: 10, maximumDamage: 20, speed: 2, damagePerSecond: 7.5 }, effects: ["Chance on hit: Fireball", "Chance on hit: Might", "Use: Shiny"] });
  const { context } = loadPlanner([sword]);
  const weights = { MAIN_HAND_DPS: 10, STRENGTH: 2 };
  const plain = context.itemScore(sword, weights, "MAIN_HAND");
  globalThis.FOREVER_ITEM_EFFECTS = { 180: {
    "Chance on hit: Fireball": { ppm: 1, damage: 120 },
    "Chance on hit: Might": { ppm: 1.5, buffs: [{ stat: "STRENGTH", amount: 200, seconds: 12 }] }
  } };
  assert.equal(context.itemScore(sword, weights, "MAIN_HAND"), Math.round((plain + 2 * 10 + 51.8 * 2) * 10) / 10);
  const noMainHand = { seconds: 0, averageHit: 0 };
  assert.equal(effectNote(sword, "Chance on hit: Fireball", noMainHand), " — counted as +2 damage per second (120 damage, about once a minute)");
  assert.equal(effectNote(sword, "Chance on hit: Might", noMainHand), " — counted as +51.8 " + statLabel("STRENGTH") + " (200 " + statLabel("STRENGTH") + " for 12 sec, about 1.5 times a minute)");
  assert.equal(effectNote(sword, "Use: Shiny", noMainHand), " — not counted");
  globalThis.FOREVER_ITEM_EFFECTS = {};
});

test("a proc on armor goes off on your main hand's hits, slowed by its internal cooldown", async () => {
  const { effectNote } = await import("../web/src/ui/upgrade-card.ts");
  const gloves = sampleItem({ id: 181, name: "Proc Gloves", slot: "HAND", effects: ["Chance on hit: Smite", "Chance on hit: Extra Swing"] });
  const { context } = loadPlanner([gloves]);
  globalThis.FOREVER_ITEM_EFFECTS = { 181: {
    "Chance on hit: Smite": { perHit: 0.15, icdSeconds: 20, damage: 50 },
    "Chance on hit: Extra Swing": { perHit: 0.05, weaponHits: 1 }
  } };
  const unarmed = { MAIN_HAND_DPS: 10, AGILITY: 1 };
  const armed = { MAIN_HAND_DPS: 10, AGILITY: 1, SWING_SECONDS: 2.5, SWING_AVERAGE_HIT: 100 };
  const plain = context.itemScore(gloves, unarmed, "HAND");
  assert.equal(context.itemScore(gloves, unarmed, "HAND"), plain);
  assert.equal(context.itemScore(gloves, armed, "HAND"), Math.round((plain + (1.4 + 2) * 10) * 10) / 10);
  assert.equal(effectNote(gloves, "Chance on hit: Smite", { seconds: 2.5, averageHit: 100 }), " — counted as +1.4 damage per second (50 damage, about 1.6 times a minute)");
  globalThis.FOREVER_ITEM_EFFECTS = {};
});

test("attack and casting speed count as haste rating, 10 rating per 1%, for the specs that use that speed", async () => {
  const { effectNote } = await import("../web/src/ui/upgrade-card.ts");
  const kissText = "Use: Increases your attack speed by 20% for 15 sec. (2 Min Cooldown)";
  const gemText = "Use: Quickens the mind, increasing the Mage's casting speed by 33% for 20 sec. (5 Min Cooldown)";
  const kiss = sampleItem({ id: 183, name: "Kiss of the Spider", slot: "TRINKET", effects: [kissText] });
  const gem = sampleItem({ id: 184, name: "Mind Quickening Gem", slot: "TRINKET", effects: [gemText] });
  const { context, character, snapshot } = loadPlanner([kiss, gem]);
  globalThis.FOREVER_ITEM_EFFECTS = {
    183: { [kissText]: { everySeconds: 120, buffs: [{ stat: "ATTACK_SPEED_PERCENT", amount: 20, seconds: 15 }] } },
    184: { [gemText]: { everySeconds: 300, buffs: [{ stat: "CASTING_SPEED_PERCENT", amount: 33, seconds: 20 }] } }
  };
  const catHaste = context.GAME_RULES.specPresets["feral-cat"].weights.HASTE_RATING;
  const cat = context.weightsForSpec(character, snapshot, "druid-feral-cat");
  assert.equal(cat.ATTACK_SPEED_PERCENT, catHaste * 10);
  assert.equal(cat.MELEE_SPEED_PERCENT, catHaste * 10);
  assert.equal(cat.CASTING_SPEED_PERCENT, undefined);
  assert.ok(Math.abs(context.itemScore(kiss, cat, "TRINKET_1") - 2.5 * catHaste * 10) < 0.06);
  assert.equal(context.itemScore(gem, cat, "TRINKET_1"), 0);
  const hunter = context.weightsForSpec(character, snapshot, "hunter-marksmanship");
  assert.equal(hunter.RANGED_SPEED_PERCENT, context.GAME_RULES.specPresets["hunter-ranged"].weights.HASTE_RATING * 10);
  assert.equal(hunter.MELEE_SPEED_PERCENT, undefined);
  const mage = context.weightsForSpec(character, snapshot, "mage-fire");
  assert.equal(context.itemScore(gem, mage, "TRINKET_1"), 22);
  assert.equal(context.itemScore(kiss, mage, "TRINKET_1"), 0);
  assert.equal(effectNote(kiss, kissText, { seconds: 0, averageHit: 0 }), " — counted as +2.5% Attack speed (20% Attack speed for 15 sec, every 2 min)");
  assert.equal(effectNote(gem, gemText, { seconds: 0, averageHit: 0 }), " — counted as +2.2% Casting speed (33% Casting speed for 20 sec, every 5 min)");
  globalThis.FOREVER_ITEM_EFFECTS = {};
});

test("a trinket's Use: buff counts as its share of the cooldown", async () => {
  const { effectNote, statLabel } = await import("../web/src/ui/upgrade-card.ts");
  const trinket = sampleItem({ id: 182, name: "Earthy Stone", slot: "TRINKET", effects: ["Use: Increases attack power by 280 for 20 sec. (2 Min Cooldown)"] });
  const { context } = loadPlanner([trinket]);
  globalThis.FOREVER_ITEM_EFFECTS = { 182: { "Use: Increases attack power by 280 for 20 sec. (2 Min Cooldown)": { everySeconds: 120, buffs: [{ stat: "ATTACK_POWER", amount: 280, seconds: 20 }] } } };
  assert.equal(context.itemScore(trinket, { ATTACK_POWER: 1 }, "TRINKET_1"), 46.7);
  assert.equal(effectNote(trinket, "Use: Increases attack power by 280 for 20 sec. (2 Min Cooldown)", { seconds: 0, averageHit: 0 }), " — counted as +46.7 " + statLabel("ATTACK_POWER") + " (280 " + statLabel("ATTACK_POWER") + " for 20 sec, every 2 min)");
  globalThis.FOREVER_ITEM_EFFECTS = {};
});
