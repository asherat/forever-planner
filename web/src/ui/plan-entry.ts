import type { ItemSource } from "../types.ts";
import type { PlanEntry } from "./gear-plan.ts";

interface EntryQuest {
  questId: number;
  name: string;
}

export function entryQuest(entry: PlanEntry): EntryQuest | null {
  const source = entry.source;
  if (entry.kind !== "quest" || source === null || source.questId === undefined) {
    return null;
  }
  return { questId: source.questId as number, name: String(source.quest) };
}

export function entrySourceLine(entry: PlanEntry): ItemSource | null {
  if (entry.kind === "owned" || entry.kind === "drop" || entry.kind === "vendor") {
    return entry.source;
  }
  return null;
}

export function entryPriceLabel(entry: PlanEntry): string {
  if (entry.kind === "auction") {
    return "Auction house: ";
  }
  if (entry.kind === "craft") {
    return "Craft it, materials about ";
  }
  if (entry.kind === "vendor") {
    return "Price: ";
  }
  return "";
}

export function entryUnknownText(entry: PlanEntry): string {
  if (entry.kind === "craft" && entry.price === null) {
    return "Craft it (material prices unknown)";
  }
  if (entry.kind === "unknown") {
    return "No known way to get it right now";
  }
  return "";
}

export function planEntryClassName(entry: PlanEntry): string {
  if (entry.offPathNote) {
    return "plan-entry plan-entry-off-path";
  }
  return "plan-entry";
}
