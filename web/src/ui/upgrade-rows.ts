import "../legacy.ts";
import type { Candidate, Character, PairedUpgradeOptions, SlotDefinition, Snapshot, UpgradeOptions } from "../types.ts";
import { compareUpgradeOptions, offPathCandidates } from "../upgrades.ts";
import { plannedItemsBySlot } from "./gear-plan.ts";
import { state } from "../state.ts";

export interface SlotUpgradeRow {
  slotDefinition: SlotDefinition;
  best: Candidate | null;
  quicker: Candidate | null;
  onTheWay: Candidate | null;
  offPath: Candidate[];
  priority: number;
}

export interface PairedUpgradeRow {
  group: true;
  slotDefinition: SlotDefinition;
  parts: SlotUpgradeRow[];
  priority: number;
}

export type UpgradeRow = SlotUpgradeRow | PairedUpgradeRow;

function isPairedOptions(options: UpgradeOptions | PairedUpgradeOptions): options is PairedUpgradeOptions {
  return "group" in options;
}

function pairKey(slotDefinition: SlotDefinition): string {
  return [slotDefinition.key, slotDefinition.pairedWith || ""].sort().join("|");
}

function rankedRow(options: UpgradeOptions, offPath: Candidate[]): SlotUpgradeRow {
  return { slotDefinition: options.slotDefinition, best: options.best, quicker: options.quicker, onTheWay: options.onTheWay, offPath: offPath, priority: options.priority };
}

function offPathRow(slotDefinition: SlotDefinition, offPath: Candidate[]): SlotUpgradeRow {
  return { slotDefinition: slotDefinition, best: null, quicker: null, onTheWay: null, offPath: offPath, priority: offPath[0].gain };
}

function highestPriority(total: number, part: SlotUpgradeRow): number {
  return Math.max(total, part.priority);
}

function isListedSlot(slotDefinition: SlotDefinition): boolean {
  return !slotDefinition.cosmetic;
}

export function upgradeRows(options: (UpgradeOptions | PairedUpgradeOptions)[], character: Character, snapshot: Snapshot): UpgradeRow[] {
  const planned = plannedItemsBySlot(character);
  function offPathOf(slotDefinition: SlotDefinition): Candidate[] {
    return offPathCandidates(slotDefinition, snapshot, character, planned[slotDefinition.key] || [], state);
  }
  function rowWithOffPath(part: UpgradeOptions): SlotUpgradeRow {
    return rankedRow(part, offPathOf(part.slotDefinition));
  }
  const rows: UpgradeRow[] = [];
  const groups = new Map<string, PairedUpgradeRow>();
  const shown = new Set<string>();
  for (const entry of options) {
    if (isPairedOptions(entry)) {
      const group: PairedUpgradeRow = { group: true, slotDefinition: entry.slotDefinition, parts: entry.parts.map(rowWithOffPath), priority: entry.priority };
      groups.set(pairKey(entry.slotDefinition), group);
      rows.push(group);
    } else {
      rows.push(rowWithOffPath(entry));
      shown.add(entry.slotDefinition.key);
    }
  }
  for (const group of groups.values()) {
    for (const part of group.parts) {
      shown.add(part.slotDefinition.key);
    }
  }
  for (const slotDefinition of window.GAME_RULES.equipmentSlots.filter(isListedSlot)) {
    if (shown.has(slotDefinition.key)) {
      continue;
    }
    const offPath = offPathOf(slotDefinition);
    if (offPath.length === 0) {
      continue;
    }
    if (!slotDefinition.pairedWith) {
      rows.push(offPathRow(slotDefinition, offPath));
      continue;
    }
    let group = groups.get(pairKey(slotDefinition));
    if (group === undefined) {
      group = { group: true, slotDefinition: slotDefinition, parts: [], priority: 0 };
      groups.set(pairKey(slotDefinition), group);
      rows.push(group);
    }
    group.parts.push(offPathRow(slotDefinition, offPath));
    group.priority = group.parts.reduce(highestPriority, 0);
  }
  return rows.sort(compareUpgradeOptions);
}
