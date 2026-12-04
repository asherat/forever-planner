import "../legacy.ts";
import { activeSpec, specPreset } from "../scoring.ts";
import { firstCraftSource, skippableDungeons } from "../sources.ts";
import { formatMoney } from "../prices.ts";
import { state } from "../state.ts";
import type { Candidate, Character, Item, ItemSource, Snapshot } from "../types.ts";
import type { IconName } from "./icons.ts";
import { skipDungeon } from "./not-interested.ts";
import { goldShortOf, offPathText, rowPrices } from "./upgrade-card.ts";
import type { OptionKind, RowPrice } from "./upgrade-card.ts";

const MAX_SOURCES_SHOWN = 2;

interface SourceRow {
  key: number;
  source: ItemSource;
}

interface PickButton {
  icon: IconName;
  label: string;
}

interface DungeonSkipper {
  name: string;
  label: string;
  skip: () => void;
}

export function optionOffPathNote(kind: OptionKind, item: Item, snapshot: Snapshot, character: Character): string {
  if (kind !== "offPath") {
    return "";
  }
  return offPathText(item, snapshot, character);
}

export function suffixNameOf(item: Item): string {
  if (!item.suffix) {
    return "";
  }
  return item.suffix.name;
}

function sourceRow(source: ItemSource, index: number): SourceRow {
  return { key: index, source: source };
}

export function shownSourceRows(sources: ItemSource[]): SourceRow[] {
  return sources.slice(0, MAX_SOURCES_SHOWN).map(sourceRow);
}

export function moreSourcesText(sources: ItemSource[]): string {
  if (sources.length <= MAX_SOURCES_SHOWN) {
    return "";
  }
  return "+" + (sources.length - MAX_SOURCES_SHOWN) + " more";
}

export function optionPrices(candidate: Candidate, sources: ItemSource[], snapshot: Snapshot, character: Character): RowPrice[] {
  return rowPrices(candidate.item, firstCraftSource(sources), snapshot, candidate.gain, specPreset(activeSpec(character, snapshot)).unit);
}

export function goldShortWarning(item: Item, snapshot: Snapshot, character: Character): string {
  const money = goldShortOf(item, snapshot, character);
  if (money === null) {
    return "";
  }
  return "More than the " + formatMoney(money) + " you have";
}

export function optionRowClass(kind: OptionKind, picked: boolean): string {
  if (kind === "offPath") {
    return "upgrade-option is-off-path";
  }
  if (picked) {
    return "upgrade-option is-picked";
  }
  return "upgrade-option";
}

export function optionPickButton(kind: OptionKind, picked: boolean, item: Item): PickButton {
  if (kind === "offPath") {
    return { icon: "remove", label: "Remove " + item.name + " from your plan" };
  }
  if (picked) {
    return { icon: "check", label: item.name + " is in your plan" };
  }
  return { icon: "plus", label: "Add " + item.name + " to your plan" };
}

function skipperFor(dungeonName: string): DungeonSkipper {
  return {
    name: dungeonName,
    label: "Skip " + dungeonName,
    skip: function skipThisDungeon() {
      skipDungeon(dungeonName);
    }
  };
}

export function optionDungeonSkippers(item: Item, snapshot: Snapshot, character: Character): DungeonSkipper[] {
  return skippableDungeons(item, snapshot, character, state).map(skipperFor);
}
