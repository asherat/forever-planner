import { ref } from "vue";
import "../legacy.ts";
import { itemById, itemName } from "../sources.ts";
import type { Character, Item, Snapshot } from "../types.ts";
import { dungeonsWithUpgrades, isUpgradeForAnySpec } from "../upgrades.ts";
import { saveSettings, selectedCharacter, state } from "../state.ts";
import { render } from "../gear.ts";

export interface UndoAction {
  kind: "item" | "dungeon";
  itemId: number;
  dungeonName: string;
  text: string;
}

export const lastHidden = ref<UndoAction | null>(null);

export function undoNoticeText(undo: UndoAction | null): string {
  if (undo === null) {
    return "";
  }
  return undo.text;
}

function rememberUndo(action: UndoAction): void {
  lastHidden.value = action;
}

export function hideItem(itemId: number): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  if (!character.hiddenItemIds) {
    character.hiddenItemIds = [];
  }
  if (character.hiddenItemIds.indexOf(itemId) === -1) {
    character.hiddenItemIds.push(itemId);
    saveSettings();
  }
  rememberUndo({ kind: "item", itemId: itemId, dungeonName: "", text: "Hid " + itemName(itemId) + "." });
  render();
}

export function skipDungeon(dungeonName: string): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  if (!character.skippedDungeons) {
    character.skippedDungeons = [];
  }
  if (character.skippedDungeons.indexOf(dungeonName) === -1) {
    character.skippedDungeons.push(dungeonName);
    saveSettings();
  }
  rememberUndo({ kind: "dungeon", itemId: 0, dungeonName: dungeonName, text: "Skipped " + dungeonName + ": its drops and quests no longer count." });
  render();
}

function isOtherValue<Value>(this: Value, value: Value): boolean {
  return value !== this;
}

export function restoreItem(itemId: number): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  character.hiddenItemIds = (character.hiddenItemIds || []).filter(isOtherValue, itemId);
  saveSettings();
  render();
}

export function restoreDungeon(dungeonName: string): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  character.skippedDungeons = (character.skippedDungeons || []).filter(isOtherValue, dungeonName);
  saveSettings();
  render();
}

export function undoLastHide(): void {
  const undo = lastHidden.value;
  lastHidden.value = null;
  if (undo === null) {
    return;
  }
  if (undo.kind === "item") {
    restoreItem(undo.itemId);
  } else {
    restoreDungeon(undo.dungeonName);
  }
}

function skippedDungeonsWithUpgrades(character: Character, snapshot: Snapshot): Set<string> {
  const skipped = character.skippedDungeons || [];
  if (state.questie === null) {
    return new Set(skipped);
  }
  return dungeonsWithUpgrades(skipped, character, snapshot, state);
}

export function pruneNotInterested(character: Character, snapshot: Snapshot): string[] {
  const removedNames: string[] = [];
  const keptItems: number[] = [];
  for (const itemId of character.hiddenItemIds || []) {
    const item = itemById(itemId);
    if (item !== null && isUpgradeForAnySpec(item, character, snapshot, state)) {
      keptItems.push(itemId);
    } else {
      removedNames.push(itemName(itemId));
    }
  }
  const keptDungeons: string[] = [];
  const stillWorthSkipping = skippedDungeonsWithUpgrades(character, snapshot);
  for (const dungeonName of character.skippedDungeons || []) {
    if (stillWorthSkipping.has(dungeonName)) {
      keptDungeons.push(dungeonName);
    } else {
      removedNames.push(dungeonName);
    }
  }
  character.hiddenItemIds = keptItems;
  character.skippedDungeons = keptDungeons;
  saveSettings();
  return removedNames;
}

interface HiddenEntry {
  key: string;
  label: string;
  item: Item | null;
  restore: () => void;
}

function dungeonEntry(dungeonName: string): HiddenEntry {
  return {
    key: "dungeon-" + dungeonName,
    label: dungeonName + " (dungeon)",
    item: null,
    restore: function bringBackDungeon() {
      restoreDungeon(dungeonName);
    }
  };
}

function itemEntry(itemId: number): HiddenEntry {
  return {
    key: "item-" + itemId,
    label: "Item " + itemId,
    item: itemById(itemId),
    restore: function bringBackItem() {
      restoreItem(itemId);
    }
  };
}

export function notInterestedEntries(): HiddenEntry[] {
  const character = selectedCharacter();
  if (character === null) {
    return [];
  }
  return (character.skippedDungeons || []).map(dungeonEntry).concat((character.hiddenItemIds || []).map(itemEntry));
}
