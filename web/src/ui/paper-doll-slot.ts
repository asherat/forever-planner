import "../legacy.ts";
import { mainHandSwing } from "../scoring.ts";
import type { Character, Item, SlotDefinition, Snapshot, UpgradeOptions } from "../types.ts";
import { characterPlan, pickedItem, slotPicks } from "./gear-plan.ts";
import { comparisonTooltip, itemTooltip, slotGainBadge } from "./upgrade-card.ts";
import type { Tooltip } from "./upgrade-card.ts";

interface SlotUpgradeTooltip {
  label: string;
  tooltip: Tooltip;
}

export function equippedSlotTooltip(slotDefinition: SlotDefinition, snapshot: Snapshot, equipped: Item | null): Tooltip {
  if (equipped === null) {
    return { title: slotDefinition.label, titleClass: "", subtitle: "Empty", lines: [] };
  }
  return itemTooltip(equipped, slotDefinition.label, mainHandSwing(snapshot));
}

export function firstPickedItem(character: Character, slotKey: string): Item | null {
  const picks = slotPicks(characterPlan(character), slotKey);
  if (picks.length === 0) {
    return null;
  }
  return pickedItem(picks[0]);
}

export function slotUpgradeTooltip(slotDefinition: SlotDefinition, snapshot: Snapshot, character: Character, picked: Item | null, options: UpgradeOptions | null): SlotUpgradeTooltip | null {
  if (picked !== null) {
    return { label: "In your plan", tooltip: comparisonTooltip(slotDefinition, snapshot, character, { item: picked, availableLevel: 0, routeLeg: null, gain: 0 }) };
  }
  if (options !== null) {
    return { label: "Best upgrade", tooltip: comparisonTooltip(slotDefinition, snapshot, character, options.best) };
  }
  return null;
}

export function slotGhostItem(equipped: Item | null, picked: Item | null, options: UpgradeOptions | null): Item | null {
  if (equipped !== null) {
    return null;
  }
  if (picked !== null) {
    return picked;
  }
  if (options !== null) {
    return options.best.item;
  }
  return null;
}

export function slotBadgeText(options: UpgradeOptions | null, character: Character): string {
  if (options === null) {
    return "";
  }
  return slotGainBadge(options.best, character);
}

export function slotHref(slotKey: string, options: UpgradeOptions | null, picked: Item | null): string | undefined {
  if (options === null && picked === null) {
    return undefined;
  }
  return "#upgrade-" + slotKey;
}

export function slotAriaLabel(slotLabel: string, equipped: Item | null, badge: string, picked: Item | null): string {
  let text = slotLabel + ": ";
  if (equipped === null) {
    text += "empty";
  } else {
    text += equipped.name;
  }
  if (badge) {
    text += ". Best upgrade " + badge;
  }
  if (picked !== null) {
    text += ". In your plan: " + picked.name;
  }
  return text;
}
