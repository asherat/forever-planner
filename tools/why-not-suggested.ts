import "../tests/helpers/globals.ts";
import { readWowFolder, useFolderScope } from "../web/src/folder-data.ts";
import { formatMoney } from "../web/src/prices.ts";
import { isRouteActive } from "../web/src/route.ts";
import { bestSuffixVariant, canUseItem, characterSpecs, exactSlotGain, isTwoHanded, isWorthwhileGain, isWorthwhileOnPath, itemScore, slotBaseline, slotItemTypes, slotShare, specLabel, suitsSpec, weightsForSpec } from "../web/src/scoring.ts";
import { cheapestCost, completedQuests, earliestSourceLevel, hasKnownSource, isReputationWithinReach, isWithinGoldLimit, itemUsableLevel, itemsInGame, obtainableSources, onlySkippedDungeons, reputationRequirementText, sourcesForCharacter } from "../web/src/sources.ts";
import { listedCharacters, loadState, state } from "../web/src/state.ts";
import { emptyBlockList, pairedUpgradeOptions, rankedCandidatesForSlot, routeAvailability, upgradeOptions } from "../web/src/upgrades.ts";
import type { Candidate, Character, FolderData, Item, ItemSource, PriceScope, SlotDefinition, Snapshot, UpgradeOptions } from "../web/src/types.ts";
import { readFromLocalFolder, runDataScripts } from "./local-wow-folder.ts";

interface Player {
  character: Character;
  snapshot: Snapshot;
}

const USAGE = "Usage: node tools/why-not-suggested.ts \"<WoW folder>\" <item id or name> [class or character name]";
const DATA_SCRIPTS = ["items.js", "item-scan.js", "item-effects.js", "quests.js", "crafting-items.js", "vendor-stock.js", "vendor-reputations.js", "zones.js", "npc-zones.js"];
const LOOKAHEADS = [3, 10];
const PAIRED_LOOKAHEAD = 3;
const TOP_CANDIDATES = 3;
const LISTED_MATCHES = 15;

function yesNo(value: boolean): string {
  if (value) {
    return "yes";
  }
  return "NO";
}

function percent(share: number): string {
  return (100 * share).toFixed(1) + "%";
}

function money(copper: number | null): string {
  if (copper === null) {
    return "no price";
  }
  return formatMoney(Math.round(copper));
}

function describeSource(source: ItemSource): string {
  const parts: string[] = [source.type];
  for (const name of [source.quest, source.npc, source.name, source.place]) {
    if (typeof name === "string" && name !== "") {
      parts.push("\"" + name + "\"");
    }
  }
  if (source.zone) {
    parts.push("in " + source.zone);
  }
  if (source.level) {
    parts.push("level " + source.level);
  }
  if (source.elite) {
    parts.push("elite");
  }
  if (source.count) {
    parts.push(source.count + " creatures");
  }
  return parts.join(" ");
}

function sourceList(sources: ItemSource[]): string {
  if (sources.length === 0) {
    return "none";
  }
  return sources.map(describeSource).join("; ");
}

function questIdsOf(item: Item, folder: FolderData): number[] {
  const questIds = new Set<number>();
  for (const source of item.sources || []) {
    if (source.type === "quest" && source.questId !== undefined) {
      questIds.add(source.questId);
    }
  }
  if (folder.questie !== null && folder.questie.items[item.id]) {
    for (const quest of folder.questie.items[item.id].quests) {
      questIds.add(quest.id);
    }
  }
  return Array.from(questIds);
}

function doneQuestsText(item: Item, snapshot: Snapshot, folder: FolderData): string {
  const done = completedQuests(snapshot);
  const doneIds = questIdsOf(item, folder).filter(function isDone(questId) {
    return done.has(questId);
  });
  if (doneIds.length === 0) {
    return "none";
  }
  return doneIds.join(", ");
}

function listOrNone(values: string[]): string {
  if (values.length === 0) {
    return "none";
  }
  return values.join(", ");
}

function goldLimitText(character: Character): string {
  if (character.maxGoldPerUpgrade === undefined || character.maxGoldPerUpgrade === null) {
    return "none";
  }
  return character.maxGoldPerUpgrade + "g";
}

function slotsFor(item: Item, snapshot: Snapshot): SlotDefinition[] {
  return window.GAME_RULES.equipmentSlots.filter(function holdsItem(slotDefinition: SlotDefinition) {
    if (slotDefinition.key === "OFF_HAND" && isTwoHanded(snapshot.equipment.MAIN_HAND)) {
      return false;
    }
    return !slotDefinition.cosmetic && slotItemTypes(slotDefinition, snapshot).indexOf(item.slot) !== -1;
  });
}

function wornText(snapshot: Snapshot, slotKey: string, weights: Record<string, number>): string {
  const worn = snapshot.equipment[slotKey];
  if (!worn) {
    return "nothing";
  }
  return worn.name + " (" + itemScore(worn, weights, slotKey).toFixed(1) + ")";
}

function slotGainLine(item: Item, snapshot: Snapshot, slotDefinition: SlotDefinition, weights: Record<string, number>): string {
  const variant = bestSuffixVariant(item, weights, slotDefinition.key);
  const gain = exactSlotGain(slotDefinition, snapshot, variant, weights);
  const baseline = slotBaseline(slotDefinition, snapshot, isTwoHanded(variant), weights);
  return "  " + slotDefinition.key + " wears " + wornText(snapshot, slotDefinition.key, weights) + ": gain " + gain.toFixed(1) + " = " + percent(slotShare(gain, baseline)) + " of the slot; 5% bar " + yesNo(isWorthwhileGain(gain, baseline)) + "; 2.5% \"On your way\" bar " + yesNo(isWorthwhileOnPath(gain, baseline));
}

function candidateText(candidate: Candidate): string {
  return candidate.item.name + " +" + candidate.gain + " @" + candidate.availableLevel;
}

function rankLine(item: Item, player: Player, slotDefinition: SlotDefinition, lookahead: number, folder: FolderData): string {
  const ranked = rankedCandidatesForSlot(slotDefinition, player.snapshot, player.character, lookahead, folder);
  const position = ranked.findIndex(function isItem(candidate) {
    return candidate.item.id === item.id;
  });
  let place = "not ranked";
  if (position !== -1) {
    place = "#" + (position + 1);
  }
  return "  look-ahead " + lookahead + ", " + slotDefinition.key + ": " + place + " of " + ranked.length + "; top " + ranked.slice(0, TOP_CANDIDATES).map(candidateText).join(", ");
}

function roleOf(item: Item, options: UpgradeOptions): string {
  if (options.best.item.id === item.id) {
    return "best";
  }
  if (options.quicker !== null && options.quicker.item.id === item.id) {
    return "quicker";
  }
  if (options.onTheWay !== null && options.onTheWay.item.id === item.id) {
    return "on your way";
  }
  return "";
}

function optionsLine(item: Item, options: UpgradeOptions): string {
  let line = "  " + options.slotDefinition.key + ": best " + candidateText(options.best);
  if (options.quicker !== null) {
    line += ", quicker " + candidateText(options.quicker);
  }
  if (options.onTheWay !== null) {
    line += ", on your way " + candidateText(options.onTheWay);
  }
  const role = roleOf(item, options);
  if (role !== "") {
    line += "  <- this item, as " + role;
  }
  return line;
}

function suggestedOptions(slots: SlotDefinition[], player: Player, folder: FolderData): UpgradeOptions[] {
  const options: UpgradeOptions[] = [];
  const done = new Set<string>();
  for (const slotDefinition of slots) {
    if (done.has(slotDefinition.key)) {
      continue;
    }
    if (slotDefinition.pairedWith) {
      done.add(slotDefinition.pairedWith);
      options.push(...pairedUpgradeOptions(slotDefinition, player.snapshot, player.character, PAIRED_LOOKAHEAD, folder).parts);
      continue;
    }
    const single = upgradeOptions(slotDefinition, player.snapshot, player.character, emptyBlockList(), PAIRED_LOOKAHEAD, folder);
    if (single !== null) {
      options.push(single);
    }
  }
  return options;
}

function suggestionLines(item: Item, slots: SlotDefinition[], player: Player, folder: FolderData): string[] {
  const options = suggestedOptions(slots, player, folder);
  if (options.length === 0) {
    return ["  nothing suggested for these slots"];
  }
  return options.map(function line(option) {
    return optionsLine(item, option);
  });
}

function specLines(item: Item, player: Player, specKey: string, folder: FolderData): string[] {
  const weights = weightsForSpec(player.character, player.snapshot, specKey);
  const slots = slotsFor(item, player.snapshot);
  const lines = ["Spec " + specLabel(specKey) + ": suits spec " + yesNo(suitsSpec(item, specKey, player.snapshot, folder))];
  for (const slotDefinition of slots) {
    lines.push(slotGainLine(item, player.snapshot, slotDefinition, weights));
  }
  for (const lookahead of LOOKAHEADS) {
    for (const slotDefinition of slots) {
      lines.push(rankLine(item, player, slotDefinition, lookahead, folder));
    }
  }
  lines.push(" Suggested at look-ahead " + PAIRED_LOOKAHEAD + ":");
  lines.push(...suggestionLines(item, slots, player, folder));
  return lines;
}

function gearForSpec(index: number): string {
  if (index === 0) {
    return "main";
  }
  return "off";
}

function everySpecLines(item: Item, player: Player, folder: FolderData): string[] {
  const savedGearFor = player.character.gearFor;
  const lines: string[] = [];
  const specs = characterSpecs(player.character, player.snapshot);
  try {
    for (let index = 0; index < specs.length; index++) {
      player.character.gearFor = gearForSpec(index);
      lines.push(...specLines(item, player, specs[index], folder));
    }
  } finally {
    player.character.gearFor = savedGearFor;
  }
  return lines;
}

function routeText(item: Item, player: Player, folder: FolderData): string {
  const available = routeAvailability(item, player.snapshot, player.character, folder);
  let text = "leveling path: none";
  if (isRouteActive(player.character)) {
    text = "leveling path: yes";
  }
  if (available === null) {
    return text + "; route availability: none (off the path)";
  }
  text += "; route availability: level " + available.level;
  if (available.leg !== null && available.leg.zone !== null) {
    text += " in " + available.leg.zone;
  }
  return text;
}

export function whyNotLines(item: Item, player: Player, folder: FolderData): string[] {
  const snapshot = player.snapshot;
  const character = player.character;
  const cost = cheapestCost(item, snapshot, character, folder);
  const skipped = onlySkippedDungeons(item, snapshot, character, folder);
  const reputation = reputationRequirementText(item, snapshot, folder) || "no requirement";
  return [
    "== " + character.displayName + ", level " + snapshot.level + " " + snapshot.className + " (" + snapshot.factionType + ", " + snapshot.ruleset + ")",
    "Can use: " + yesNo(canUseItem(item, snapshot, folder)) + " | reputation within reach: " + yesNo(isReputationWithinReach(item, snapshot, folder)) + " (" + reputation + ") | quests already done: " + doneQuestsText(item, snapshot, folder),
    "Sources: " + sourceList(sourcesForCharacter(item, snapshot, character, folder)),
    "Obtainable: " + sourceList(obtainableSources(item, snapshot, character, folder)) + " | known source " + yesNo(hasKnownSource(item, snapshot, character, folder)) + " | only from skipped dungeons: " + listOrNone(skipped),
    "Cheapest way " + money(cost) + " | gold limit " + goldLimitText(character) + " | within it " + yesNo(isWithinGoldLimit(cost, character)),
    "Usable from level " + itemUsableLevel(item, snapshot, folder) + " | earliest source level " + earliestSourceLevel(item, snapshot, character, folder) + " | " + routeText(item, player, folder),
    ...everySpecLines(item, player, folder)
  ];
}

function itemsNamed(items: Item[], query: string): Item[] {
  const wanted = query.toLowerCase();
  const exact = items.filter(function hasName(item) {
    return item.name.toLowerCase() === wanted;
  });
  if (exact.length > 0) {
    return exact;
  }
  return items.filter(function nameContains(item) {
    return item.name.toLowerCase().includes(wanted);
  });
}

function itemText(item: Item): string {
  return item.name + " (" + item.id + ", " + item.slot + ", usable from " + (item.usableLevel || 1) + ")";
}

export function matchingItems(items: Item[], query: string): Item[] {
  if (/^\d+$/.test(query)) {
    const itemId = Number(query);
    return items.filter(function hasId(item) { return item.id === itemId; });
  }
  return itemsNamed(items, query);
}

export function chosenItem(matches: Item[], query: string): Item | null {
  if (matches.length === 1 || (matches.length > 1 && matches[0].name.toLowerCase() === query.toLowerCase())) {
    return matches[0];
  }
  return null;
}

function noItemText(matches: Item[], query: string): string {
  if (matches.length === 0) {
    return "No gear item matches \"" + query + "\".";
  }
  return ["Several items match \"" + query + "\"; give the item ID instead:"].concat(matches.slice(0, LISTED_MATCHES).map(itemText)).join("\n  ");
}

function isWanted(character: Character, snapshot: Snapshot, query: string): boolean {
  if (query === "") {
    return true;
  }
  const wanted = query.toLowerCase();
  const name = character.displayName.toLowerCase();
  return snapshot.className.toLowerCase() === wanted || name === wanted || name.startsWith(wanted + " ");
}

export function matchingPlayers(query: string): Player[] {
  const players: Player[] = [];
  for (const character of listedCharacters()) {
    const snapshot = state.snapshots[character.slug];
    if (isWanted(character, snapshot, query)) {
      players.push({ character: character, snapshot: snapshot });
    }
  }
  return players;
}

function questieItemIds(): number[] {
  const itemIds = new Set<number>();
  for (const item of window.FOREVER_ITEMS) {
    itemIds.add(item.id);
    for (const source of item.sources || []) {
      for (const reagent of (source.reagents || []) as { id: number }[]) {
        itemIds.add(reagent.id);
      }
    }
  }
  return Array.from(itemIds);
}

function questieQuestIds(): number[] {
  const questIds = new Set<number>();
  for (const item of window.FOREVER_ITEMS) {
    for (const source of item.sources || []) {
      if (source.type === "quest" && source.questId !== undefined) {
        questIds.add(source.questId);
      }
    }
  }
  return Array.from(questIds);
}

function selectedScope(): PriceScope {
  const snapshot = state.snapshots[state.settings.selectedCharacterSlug || ""];
  if (!snapshot) {
    return { ruleset: "", faction: "" };
  }
  return { ruleset: snapshot.ruleset, faction: snapshot.faction as string };
}

function folderData(): FolderData {
  return { questie: state.questie, tsm: state.tsm, inventory: state.inventory };
}

function characterList(): string {
  return listedCharacters().map(function describe(character) {
    const snapshot = state.snapshots[character.slug];
    return character.displayName + " (" + snapshot.level + " " + snapshot.className + ")";
  }).join(", ");
}

function scanLine(item: Item, allItems: Item[]): string {
  const inGame = window.FOREVER_ITEMS.some(function isItem(candidate) {
    return candidate.id === item.id;
  });
  return "In game per the last item scan: " + yesNo(inGame) + " (" + (allItems.length - window.FOREVER_ITEMS.length) + " items left out by the scan)";
}

async function main(): Promise<void> {
  const wowFolder = process.argv[2];
  const itemQuery = process.argv[3];
  const characterQuery = process.argv[4] || "";
  if (!wowFolder || !itemQuery) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  runDataScripts(DATA_SCRIPTS);
  const allItems = window.FOREVER_ITEMS;
  const matches = matchingItems(allItems, itemQuery);
  const item = chosenItem(matches, itemQuery);
  if (item === null) {
    console.error(noItemText(matches, itemQuery));
    process.exitCode = 1;
    return;
  }
  window.FOREVER_ITEMS = itemsInGame(allItems, window.FOREVER_ITEM_SCAN);
  readFromLocalFolder(wowFolder);
  useFolderScope({ currentPriceScope: selectedScope, questieItemIds: questieItemIds, questieQuestIds: questieQuestIds });
  loadState();
  await readWowFolder(false);
  const players = matchingPlayers(characterQuery);
  if (players.length === 0) {
    console.error("No character matches \"" + characterQuery + "\". Characters: " + characterList());
    process.exitCode = 1;
    return;
  }
  console.log("Item: " + itemText(item));
  console.log(scanLine(item, allItems));
  console.log("Your browser keeps your leveling path, hidden items, skipped dungeons, gold limit and look-ahead; this tool can't see them and uses the defaults: no path, nothing hidden or skipped, no gold limit, look-ahead 3.");
  for (const player of players) {
    state.settings.selectedCharacterSlug = player.character.slug;
    await readWowFolder(false);
    console.log("\n" + whyNotLines(item, player, folderData()).join("\n"));
  }
}

if (import.meta.main) {
  await main();
}
