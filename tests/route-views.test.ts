import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { resetPlanner } from "./helpers/realm.ts";
import { encodeBase64 } from "./helpers/cbor.ts";
import { questieDetails, sampleItem, slotOf } from "./helpers/fixtures.ts";
import { QUESTIE } from "../web/src/questie.ts";
import type { ChainStep, Place, QuestieDetails } from "../web/src/questie.ts";
import { chooseZone, routeEditor } from "../web/src/route.ts";
import type { PendingGap } from "../web/src/route.ts";
import type { GuideZone, ItemSource, RouteLeg } from "../web/src/types.ts";
import type { PairedUpgradeRow, SlotUpgradeRow } from "../web/src/ui/upgrade-rows.ts";
import { linkedSourceOf, sourceLineClasses, sourceLineTabIndex, sourceMapAttributes } from "../web/src/ui/source-line.ts";
import { alsoAvailableSteps, chainProgressText, chainQuestTitle, chainStepsFor, firstAvailableStep, isQuestieConnected, moreStepsText, questPlaceClasses, questPlaceCoordinates, questPlaceMapAttributes, questPlaceText, questPlaceWaypoint } from "../web/src/ui/quest-steps.ts";
import {
  currentRoutePanel, emptyLevelsEarlyText, emptyLevelsFillers, emptyLevelsQuestion, gapEarlyStartText, gapFillerChoices, gapQuestionText, laterZoneChoices, nextZoneQuestion,
  readyZoneChoices, routeLegClasses, routeLegMapAttributes, routeLegRows, routeLegTier, routeLegWarnings, routePanelEnd, routePanelLegs, routePathStatus, routeZoneLabelClasses,
  routeZoneSuggestions, routeZoneTabIndex, showsZoneToggle, stayInZoneText, zoneChoiceClasses, zoneToggleText
} from "../web/src/ui/route-views.ts";
import { priorityGroupView, prioritySingleView } from "../web/src/ui/priority-entry.ts";
import { undoNoticeText } from "../web/src/ui/not-interested.ts";

const WOWHEAD = "https://www.wowhead.com/forever/";
const REAL_GUIDE = window.ZONE_GUIDE;

function guideZone(name: string, tier: string, minLevel: number, maxLevel: number, faction: string): GuideZone {
  return { name: name, tier: tier, minLevel: minLevel, maxLevel: maxLevel, faction: faction, note: "" };
}

const SUNFIELD = guideZone("Sunfield", "S", 40, 50, "both");
const ASHVALE = guideZone("Ashvale", "A", 38, 46, "both");
const EMBERPEAK = guideZone("Emberpeak", "B", 39, 47, "both");
const GREYWOOD = guideZone("Greywood", "C", 40, 48, "horde");
const DUNMOOR = guideZone("Dunmoor", "B", 40, 50, "alliance");
const MIRELANDS = guideZone("Mirelands", "D", 40, 50, "both");
const FROSTCLIFF = guideZone("Frostcliff", "A", 50, 58, "both");
const HIGHPEAK = guideZone("Highpeak", "S", 55, 60, "both");

function useTestGuide(): ReturnType<typeof resetPlanner> {
  const setUp = resetPlanner();
  routeEditor.pendingGap = null;
  window.ZONE_GUIDE = { credit: "", tierOrder: ["S", "A", "B", "C", "D"], zones: [SUNFIELD, ASHVALE, EMBERPEAK, GREYWOOD, DUNMOOR, MIRELANDS, FROSTCLIFF, HIGHPEAK] };
  window.FOREVER_MAPS = {
    continents: { Kalimdor: { uiMapId: 1414 } },
    zones: {
      "Sunfield": { continent: "Kalimdor", uiMapId: 1500, rectangle: [0, 0, 1, 1] },
      "Tanaris": { continent: "Kalimdor", uiMapId: 1446, rectangle: [0.25, 0.5, 0.75, 1] }
    }
  };
  return setUp;
}

afterEach(function restoreGuide() {
  window.ZONE_GUIDE = REAL_GUIDE;
});

function leg(zone: string | null, fromLevel: number, toLevel: number, removedZones?: string[]): RouteLeg {
  return { zone: zone, fromLevel: fromLevel, toLevel: toLevel, removedZones: removedZones || [] };
}

function zoneNames(zones: { zone: GuideZone }[]): string[] {
  return zones.map(function nameOf(entry) {
    return entry.zone.name;
  });
}

function chainStep(id: number, name: string, questLevel: number): ChainStep {
  return { id: id, name: name, questLevel: questLevel, requiredLevel: questLevel, zone: "Tanaris", faction: null, classes: 0, starter: null, requiresAll: [], requiresAny: [] };
}

function place(fields: Partial<Place>): Place {
  return Object.assign({ kind: "npc", name: "Mira Dunwell", title: "", zone: "Tanaris", x: 65, y: 21 }, fields);
}

function tocLine(key: string, value: string): string {
  return "## X-" + key + ": " + value;
}

function slotRow(slotKey: string): SlotUpgradeRow {
  return { slotDefinition: slotOf(slotKey), best: null, quicker: null, onTheWay: null, offPath: [], priority: 1 };
}

test("a quest, vendor or drop source links its name to Wowhead with its details around it", function linksSourceNames() {
  useTestGuide();
  assert.deepEqual(linkedSourceOf({ type: "quest", questId: 7, quest: "Bandit Trouble", level: 20, zone: "The Barrens" }), { prefix: "Quest: ", url: WOWHEAD + "quest=7", name: "Bandit Trouble", suffix: " (level 20, The Barrens)" });
  assert.deepEqual(linkedSourceOf({ type: "quest", questId: 8, quest: "Ogre Den", elite: true, questLevel: 45, zone: "Tanaris" }), { prefix: "Elite quest: ", url: WOWHEAD + "quest=8", name: "Ogre Den", suffix: " (level 45, bring a group, Tanaris)" });
  assert.deepEqual(linkedSourceOf({ type: "vendor", npcId: 55, npc: "Torvan Ashgrip", title: "Armorer", zone: "The Barrens" }), { prefix: "Vendor: ", url: WOWHEAD + "npc=55", name: "Torvan Ashgrip", suffix: ", Armorer (The Barrens)" });
  assert.deepEqual(linkedSourceOf({ type: "vendor", npcId: 56, npc: "Wandering Trader" }), { prefix: "Vendor: ", url: WOWHEAD + "npc=56", name: "Wandering Trader", suffix: "" });
  assert.deepEqual(linkedSourceOf({ type: "drop", npcId: 77, npc: "Sandscale Raider", minLevel: 44, maxLevel: 45, rank: 1, zone: "Tanaris" }), { prefix: "Drops from ", url: WOWHEAD + "npc=77", name: "Sandscale Raider", suffix: " (level 44-45, elite, Tanaris)" });
  assert.equal(linkedSourceOf({ type: "craft", profession: "Tailoring" }), null);
});

test("a source line with a map is marked and focusable, and one without a map is neither", function marksSourceLinesWithMaps() {
  useTestGuide();
  const vendor: ItemSource = { type: "vendor", npcId: 55, npc: "Torvan Ashgrip", zone: "Tanaris", x: 45, y: 58 };
  const attributes = sourceMapAttributes(vendor);
  assert.deepEqual(attributes, { "data-map-zone": "Tanaris", "data-map-x": "45", "data-map-y": "58", "data-map-caption": "Torvan Ashgrip, Tanaris (45.0, 58.0)" });
  assert.equal(sourceLineClasses(attributes), "has-map");
  assert.equal(sourceLineTabIndex(attributes), 0);
  const craft = sourceMapAttributes({ type: "craft", profession: "Tailoring" });
  assert.deepEqual(craft, {});
  assert.equal(sourceLineClasses(craft), undefined);
  assert.equal(sourceLineTabIndex(craft), undefined);
});

test("a quest giver reads who, their title and zone, an item start reads what starts it, and an unknown giver says so", function describesQuestGivers() {
  assert.equal(questPlaceText(place({ title: "Fight Promoter" })), "From Mira Dunwell, Fight Promoter in Tanaris");
  assert.equal(questPlaceText(place({ zone: "" })), "From Mira Dunwell");
  assert.equal(questPlaceText(place({ kind: "item", name: "Torn Letter", title: "Ignored", zone: "" })), "Starts from Torn Letter");
  assert.equal(questPlaceText(null), "Quest giver unknown");
});

test("a quest giver in a mapped zone gets a hover map, and one with coordinates a waypoint", function mapsQuestGivers() {
  useTestGuide();
  const giver = place({});
  const attributes = questPlaceMapAttributes(giver);
  assert.deepEqual(attributes, { "data-map-zone": "Tanaris", "data-map-x": "65", "data-map-y": "21", "data-map-caption": "Tanaris (65.0, 21.0)" });
  assert.equal(questPlaceClasses(attributes), "quest-step-place has-map");
  assert.equal(questPlaceWaypoint(giver), "/way Tanaris 65.0 21.0");
  assert.equal(questPlaceCoordinates(giver), "(65.0, 21.0)");
  const unmapped = questPlaceMapAttributes(place({ zone: "Duskwood" }));
  assert.deepEqual(unmapped, {});
  assert.equal(questPlaceClasses(unmapped), "quest-step-place");
  assert.deepEqual(questPlaceMapAttributes(place({ zone: "" })), {});
  assert.deepEqual(questPlaceMapAttributes(null), {});
  assert.equal(questPlaceWaypoint(null), "");
  assert.equal(questPlaceCoordinates(place({ x: null, y: null })), "");
  assert.equal(questPlaceCoordinates(null), "");
});

test("a quest chain is read only with Questie connected, without the other faction's steps", function readsChainsForTheCharacter() {
  const { snapshot } = resetPlanner();
  const toc = [
    "## Interface: 16001",
    "## Version: 9.9.9",
    tocLine("Quest-1-S", encodeBase64({ 1: "First Step", 5: 40, 17: 17 })),
    tocLine("Quest-2-S", encodeBase64({ 1: "Alliance Detour", 5: 40, 6: 77, 17: 17 })),
    tocLine("Quest-3-S", encodeBase64({ 1: "Final Step", 5: 42, 17: 17 })),
    tocLine("Quest-3-12", encodeBase64([1, 2]))
  ].join("\r\n");
  const details = QUESTIE.buildDetails(toc, [], { 17: "The Barrens" }, []);
  assert.equal(isQuestieConnected(details), true);
  assert.deepEqual(chainStepsFor(details, 3, snapshot).map(function stepName(step) {
    return step.name;
  }), ["First Step", "Final Step"]);
  assert.equal(isQuestieConnected(null), false);
  assert.deepEqual(chainStepsFor(null, 3, snapshot), []);
  const withoutReader = Object.assign(questieDetails({}), { reader: undefined }) as unknown as QuestieDetails;
  assert.equal(isQuestieConnected(withoutReader), false);
  assert.deepEqual(chainStepsFor(withoutReader, 3, snapshot), []);
});

test("a chain shows its progress, its first open step as the title, one more open step and how many others", function showsChainSteps() {
  const opening = chainStep(1, "Opening", 40);
  const branches = [chainStep(2, "Branch A", 41), chainStep(3, "Branch B", 41), chainStep(4, "Branch C", 42), chainStep(5, "Branch D", 42)];
  const first = firstAvailableStep(branches);
  assert.deepEqual(first, { step: branches[0], url: WOWHEAD + "quest=2", level: " (level 41)" });
  assert.deepEqual(chainQuestTitle(first, "Reward Quest", 9), { name: "Branch A", url: WOWHEAD + "quest=2", level: " (level 41)" });
  assert.equal(chainProgressText([opening].concat(branches), new Set([1])), "1 of 5 quests in this chain done");
  assert.deepEqual(alsoAvailableSteps(branches), [{ step: branches[1], url: WOWHEAD + "quest=3", level: " (level 41)" }]);
  assert.equal(moreStepsText(branches), "+2 more you can pick up now");
  assert.equal(moreStepsText(branches.slice(0, 2)), "");
});

test("a lone quest or a finished chain keeps the quest's own name and link and shows no progress", function showsLoneQuest() {
  assert.equal(chainProgressText([chainStep(9, "Reward Quest", 40)], new Set()), "");
  assert.equal(firstAvailableStep([]), null);
  assert.deepEqual(chainQuestTitle(null, "Reward Quest", 9), { name: "Reward Quest", url: WOWHEAD + "quest=9", level: "" });
  assert.deepEqual(alsoAvailableSteps([chainStep(9, "Reward Quest", 40)]), []);
  assert.equal(moreStepsText([]), "");
});

test("a leg shows its zone's tier, marks the leg you are on or past, and a zone outside the guide reads as tier C without a map", function showsLegState() {
  useTestGuide();
  const sunfield = leg("Sunfield", 42, 46);
  assert.equal(routeLegTier(SUNFIELD), "S");
  assert.equal(routeLegTier(null), "C");
  assert.equal(routeLegClasses(sunfield, "S", 40), "route-leg tier-orange");
  assert.equal(routeLegClasses(sunfield, "S", 43), "route-leg tier-orange route-leg-current");
  assert.equal(routeLegClasses(sunfield, "S", 46), "route-leg tier-orange route-leg-done");
  const attributes = routeLegMapAttributes(SUNFIELD);
  assert.deepEqual(attributes, { "data-map-zone": "Sunfield", "data-map-caption": "Sunfield" });
  assert.equal(routeZoneLabelClasses(attributes), "route-leg-zone has-map");
  assert.equal(routeZoneTabIndex(SUNFIELD), 0);
  assert.deepEqual(routeLegMapAttributes(null), {});
  assert.equal(routeZoneLabelClasses({}), "route-leg-zone");
  assert.equal(routeZoneTabIndex(null), undefined);
});

test("a leg warns when it runs past its zone's range or starts below the zone's level", function warnsAboutLegs() {
  assert.deepEqual(routeLegWarnings(leg("Sunfield", 38, 52), SUNFIELD), [" past the zone's range, quests turn green", " · starts before the zone's level 40, quests will be harder"]);
  assert.deepEqual(routeLegWarnings(leg("Sunfield", 39, 51), SUNFIELD), []);
  assert.deepEqual(routeLegWarnings(leg("Nowhere", 38, 52), null), []);
});

test("the route panel follows the selected character and its path, and is empty without a snapshot", function followsSelectedCharacter() {
  const { character, snapshot, state } = useTestGuide();
  chooseZone(character, snapshot, "Sunfield");
  const panel = currentRoutePanel();
  assert.ok(panel !== null);
  assert.equal(panel.character.slug, character.slug);
  assert.equal(panel.snapshot.level, snapshot.level);
  assert.deepEqual(routePanelLegs(panel), [leg("Sunfield", 43, 50)]);
  assert.equal(routePanelEnd(panel), 50);
  Reflect.deleteProperty(state.snapshots, character.slug);
  assert.equal(currentRoutePanel(), null);
  assert.deepEqual(routePanelLegs(null), []);
  assert.equal(routePanelEnd(null), 0);
});

test("each leg row knows the zone after it and whether its levels are empty", function buildsLegRows() {
  const legs = [leg("Sunfield", 42, 46), leg(null, 46, 50, ["Ashvale"]), leg("Frostcliff", 50, 58)];
  assert.deepEqual(routeLegRows(legs), [
    { key: "0-Sunfield", leg: legs[0], index: 0, isEmpty: false, nextZone: "" },
    { key: "1-null", leg: legs[1], index: 1, isEmpty: true, nextZone: "Frostcliff" },
    { key: "2-Frostcliff", leg: legs[2], index: 2, isEmpty: false, nextZone: "" }
  ]);
});

test("a path is open below level 60, has empty levels while a removed zone leaves a hole, and is done otherwise", function tellsPathStatus() {
  assert.equal(routePathStatus(46, [leg("Sunfield", 42, 46)]), "open");
  assert.equal(routePathStatus(60, [leg("Sunfield", 42, 50), leg(null, 50, 55, ["Frostcliff"]), leg("Highpeak", 55, 60)]), "empty-levels");
  assert.equal(routePathStatus(60, [leg("Sunfield", 42, 55), leg("Highpeak", 55, 60)]), "done");
});

test("the panel asks where you level now, then where next from the path's end", function asksWhereNext() {
  assert.equal(nextZoneQuestion([], 43), "Where are you leveling now?");
  assert.equal(nextZoneQuestion([leg("Sunfield", 42, 46)], 46), "From level 46, where next?");
});

test("zone suggestions start at the path's end for the character's faction and leave out the zone you are in", function suggestsFromPathEnd() {
  const { character, snapshot } = useTestGuide();
  const panel = { character: character, snapshot: snapshot };
  const suggestions = routeZoneSuggestions(panel, [leg("Sunfield", 42, 46)], 46);
  assert.deepEqual(suggestions.ready.map(function nameOf(zone) {
    return zone.name;
  }), ["Emberpeak", "Greywood", "Mirelands"]);
  assert.deepEqual(suggestions.later, [FROSTCLIFF]);
  assert.deepEqual(routeZoneSuggestions(null, [], 46), { ready: [], later: [] });
});

test("ready zones are labelled with their level range and later zones with the level they start at", function labelsZoneChoices() {
  assert.deepEqual(readyZoneChoices([SUNFIELD]), [{ zone: SUNFIELD, label: "40–50" }]);
  assert.deepEqual(laterZoneChoices([FROSTCLIFF]), [{ zone: FROSTCLIFF, label: "starts at 50" }]);
});

test("the zone toggle counts the hidden zones, offers fewer once all show, and hides when nothing is hidden", function togglesZones() {
  assert.equal(zoneToggleText(false, 4), "Show all zones (4 more)");
  assert.equal(zoneToggleText(true, 0), "Show fewer zones");
  assert.equal(showsZoneToggle(false, 4), true);
  assert.equal(showsZoneToggle(true, 0), true);
  assert.equal(showsZoneToggle(false, 0), false);
});

test("a zone choice carries its tier colour and is marked when it has a map", function colorsZoneChoices() {
  assert.equal(zoneChoiceClasses(SUNFIELD, {}), "zone-choice tier-orange");
  assert.equal(zoneChoiceClasses(GREYWOOD, { "data-map-zone": "Greywood" }), "zone-choice tier-grey has-map");
});

test("empty levels name the removed zones and offer up to three other zones that fit them", function fillsEmptyLevels() {
  useTestGuide();
  const empty = leg(null, 42, 46, ["Ashvale", "Dunmoor"]);
  assert.equal(emptyLevelsQuestion(empty), "Levels 42–46 are empty (you removed Ashvale and Dunmoor). Where do you want to level instead?");
  assert.deepEqual(emptyLevelsFillers(empty, "Frostcliff", "HORDE"), [
    { zone: SUNFIELD, classes: "route-gap-option tier-orange", text: " Sunfield from 42 to 46" },
    { zone: EMBERPEAK, classes: "route-gap-option tier-green", text: " Emberpeak from 42 to 46" },
    { zone: GREYWOOD, classes: "route-gap-option tier-grey", text: " Greywood from 42 to 46" }
  ]);
});

test("starting the next zone earlier warns only when it starts above the empty levels", function startsNextZoneEarlier() {
  useTestGuide();
  assert.equal(emptyLevelsEarlyText(leg(null, 46, 50), "Frostcliff"), "Start Frostcliff at 46 (quests will be harder)");
  assert.equal(emptyLevelsEarlyText(leg(null, 49, 50), "Frostcliff"), "Start Frostcliff at 49");
});

test("a level gap offers to stay in the last zone, fill it in one of three zones, or start early", function closesGaps() {
  useTestGuide();
  const gap: PendingGap = { zone: "Frostcliff", fromLevel: 46, startLevel: 50 };
  assert.equal(gapQuestionText(gap), "Frostcliff starts at level 50, but your path reaches 46. How do you want to close the gap?");
  assert.equal(stayInZoneText(gap, [leg("Sunfield", 42, 46)]), "Stay in Sunfield until 50");
  assert.equal(stayInZoneText(gap, []), "");
  const fillers = gapFillerChoices(gap, "HORDE");
  assert.deepEqual(zoneNames(fillers), ["Sunfield", "Emberpeak", "Greywood"]);
  assert.deepEqual(fillers[0], { zone: SUNFIELD, classes: "route-gap-option tier-orange", text: " Fill 46–50 in Sunfield" });
  assert.equal(gapEarlyStartText(gap), "Start Frostcliff early at 46 (quests will be harder)");
});

test("a paired slot lists each part with what it replaces or a line to fill the empty slot", function showsPairedSlots() {
  const { snapshot } = resetPlanner();
  const ring = sampleItem({ id: 11, name: "Band", slot: "FINGER" });
  snapshot.equipment = { FINGER_1: ring };
  const parts = [slotRow("FINGER_1"), slotRow("FINGER_2")];
  const paired: PairedUpgradeRow = { group: true, slotDefinition: slotOf("FINGER_1"), parts: parts, priority: 1 };
  assert.deepEqual(priorityGroupView(paired, snapshot), {
    label: "Rings",
    parts: [
      { options: parts[0], anchor: "upgrade-FINGER_1", equipped: ring, emptyText: "Fill your empty ring slot" },
      { options: parts[1], anchor: "upgrade-FINGER_2", equipped: null, emptyText: "Fill your empty ring slot" }
    ]
  });
  assert.equal(prioritySingleView(paired, snapshot), null);
});

test("a single slot shows what you wear in it and is no group", function showsSingleSlots() {
  const { snapshot } = resetPlanner();
  const helm = sampleItem({ id: 12, name: "Helm" });
  snapshot.equipment = { HEAD: helm };
  const head = slotRow("HEAD");
  assert.deepEqual(prioritySingleView(head, snapshot), { options: head, anchor: "upgrade-HEAD", equipped: helm, emptyText: "Fill your empty head slot" });
  assert.equal(priorityGroupView(head, snapshot), null);
});

test("the undo notice shows what was last hidden, and nothing when there is nothing to undo", function showsUndoText() {
  assert.equal(undoNoticeText({ kind: "item", itemId: 11, dungeonName: "", text: "Hid Band." }), "Hid Band.");
  assert.equal(undoNoticeText(null), "");
});
