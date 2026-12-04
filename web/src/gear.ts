import "./legacy.ts";
import { readWowFolder, useFolderScope } from "./folder-data.ts";
import type { PriceScope } from "./types.ts";
import { enableMapPopovers } from "./ui/map-popover.ts";
import { dropFinishedZones } from "./route.ts";
import { itemsInGame } from "./sources.ts";
import { restoreAddonCharacters } from "./addon.ts";
import { loadState, saveSettings, selectedCharacter, setStatus, state } from "./state.ts";
import type { BlockList, Character, PairedUpgradeOptions, SlotDefinition, Snapshot, UpgradeOptions } from "./types.ts";
import { blockQuestPicks, compareUpgradeOptions, emptyBlockList, pairedUpgradeOptions, upgradeOptions } from "./upgrades.ts";

interface SlotRanking {
  character: Character;
  snapshot: Snapshot;
  lookaheadLevels: number;
  optionsBySlot: Record<string, UpgradeOptions>;
  allOptions: (UpgradeOptions | PairedUpgradeOptions)[];
  handledPairs: Set<string>;
  weaponQuests: BlockList;
}

function rankPairedSlots(ranking: SlotRanking, slotDefinition: SlotDefinition, pairedWith: string): void {
  ranking.handledPairs.add(slotDefinition.key);
  ranking.handledPairs.add(pairedWith);
  const group = pairedUpgradeOptions(slotDefinition, ranking.snapshot, ranking.character, ranking.lookaheadLevels, state);
  for (const part of group.parts) {
    ranking.optionsBySlot[part.slotDefinition.key] = part;
  }
  if (group.parts.length > 0) {
    ranking.allOptions.push(group);
  }
}

function blockedQuestsFor(slotDefinition: SlotDefinition, weaponQuests: BlockList): BlockList {
  if (slotDefinition.key === "MAIN_HAND" || slotDefinition.key === "OFF_HAND") {
    return weaponQuests;
  }
  return emptyBlockList();
}

function rankSlot(ranking: SlotRanking, slotDefinition: SlotDefinition): void {
  const blocked = blockedQuestsFor(slotDefinition, ranking.weaponQuests);
  const options = upgradeOptions(slotDefinition, ranking.snapshot, ranking.character, blocked, ranking.lookaheadLevels, state);
  if (options === null) {
    return;
  }
  if (slotDefinition.key === "MAIN_HAND") {
    blockQuestPicks(options, ranking.snapshot, ranking.character, ranking.weaponQuests, state);
  }
  ranking.optionsBySlot[slotDefinition.key] = options;
  ranking.allOptions.push(options);
}

function rankEverySlot(ranking: SlotRanking): void {
  for (const slotDefinition of window.GAME_RULES.equipmentSlots) {
    if (slotDefinition.cosmetic || ranking.handledPairs.has(slotDefinition.key)) {
      continue;
    }
    if (slotDefinition.pairedWith) {
      rankPairedSlots(ranking, slotDefinition, slotDefinition.pairedWith);
    } else {
      rankSlot(ranking, slotDefinition);
    }
  }
}

export function render(): void {
  const character = selectedCharacter();
  if (character === null || !state.snapshots[character.slug]) {
    return;
  }
  const snapshot = state.snapshots[character.slug];
  const lookaheadLevels = Number(state.settings.lookaheadLevels);
  if (dropFinishedZones(character, snapshot).length > 0) {
    saveSettings();
  }
  const ranking: SlotRanking = { character: character, snapshot: snapshot, lookaheadLevels: lookaheadLevels, optionsBySlot: {}, allOptions: [], handledPairs: new Set<string>(), weaponQuests: emptyBlockList() };
  rankEverySlot(ranking);
  state.upgradesBySlot = ranking.optionsBySlot;
  ranking.allOptions.sort(compareUpgradeOptions);
  state.upgradeOptions = ranking.allOptions;
}

function currentPriceScope(): PriceScope {
  const character = selectedCharacter();
  if (character !== null && state.snapshots[character.slug]) {
    const snapshot = state.snapshots[character.slug];
    return { ruleset: snapshot.ruleset, faction: snapshot.faction as string };
  }
  return { ruleset: "", faction: "" };
}

function questieQuestIds(): number[] {
  const questIds = new Set<number>();
  for (const item of window.FOREVER_ITEMS) {
    for (const source of item.sources || []) {
      if (source.type === "quest") {
        questIds.add(source.questId as number);
      }
    }
  }
  return Array.from(questIds);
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

export function handleTsmStartupError(error: Error): void {
  setStatus("Could not read your WoW folder: " + error.message, "error");
}

function leaveOutItemsNotInGame(): void {
  if (window.FOREVER_ITEMS) {
    window.FOREVER_ITEMS = itemsInGame(window.FOREVER_ITEMS, window.FOREVER_ITEM_SCAN);
  }
}

export function startGearPage(): void {
  leaveOutItemsNotInGame();
  useFolderScope({ currentPriceScope: currentPriceScope, questieItemIds: questieItemIds, questieQuestIds: questieQuestIds });
  enableMapPopovers();
  loadState();
  restoreAddonCharacters();
  if (!window.FOREVER_ITEMS) {
    setStatus("Game data is missing (web/data/items.js). Pull the latest version of the planner.", "error");
    return;
  }
  render();
  readWowFolder(false).then(render).catch(handleTsmStartupError);
}
