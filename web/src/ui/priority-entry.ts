import type { Item, Snapshot } from "../types.ts";
import type { PairedUpgradeRow, SlotUpgradeRow, UpgradeRow } from "./upgrade-rows.ts";

export interface PriorityPartView {
  options: SlotUpgradeRow;
  anchor: string;
  equipped: Item | null;
  emptyText: string;
}

export interface PriorityGroupView {
  label: string | undefined;
  parts: PriorityPartView[];
}

function isGroup(options: UpgradeRow): options is PairedUpgradeRow {
  return "group" in options;
}

function priorityPartView(part: SlotUpgradeRow, snapshot: Snapshot): PriorityPartView {
  const equipped = snapshot.equipment[part.slotDefinition.key];
  return {
    options: part,
    anchor: "upgrade-" + part.slotDefinition.key,
    equipped: equipped || null,
    emptyText: "Fill your empty " + part.slotDefinition.label.toLowerCase() + " slot"
  };
}

export function priorityGroupView(options: UpgradeRow, snapshot: Snapshot): PriorityGroupView | null {
  if (!isGroup(options)) {
    return null;
  }
  return {
    label: options.slotDefinition.groupLabel,
    parts: options.parts.map(function partOfGroup(part) {
      return priorityPartView(part, snapshot);
    })
  };
}

export function prioritySingleView(options: UpgradeRow, snapshot: Snapshot): PriorityPartView | null {
  if (isGroup(options)) {
    return null;
  }
  return priorityPartView(options, snapshot);
}
