import "../legacy.ts";
import { CLASS_BITS } from "../sources.ts";
import type { Snapshot } from "../types.ts";
import { QUESTIE } from "../questie.ts";
import type { ChainStep, Place, QuestieDetails } from "../questie.ts";
import { hasMap, mapTargetAttributes } from "./map-target.ts";
import type { MapAttributes } from "./map-target.ts";
import { placeForSource } from "../map-popover.ts";
import { WOWHEAD_URL } from "../prices.ts";
import { setStatus } from "../state.ts";

const AVAILABLE_STEPS_SHOWN = 2;

export interface ChainStepView {
  step: ChainStep;
  url: string;
  level: string;
}

export interface QuestTitle {
  name: string;
  url: string;
  level: string;
}

function isChainStepForCharacter(step: ChainStep, snapshot: Snapshot): boolean {
  if (step.faction !== null && step.faction !== snapshot.factionType) {
    return false;
  }
  const classBit = CLASS_BITS[snapshot.className];
  return !step.classes || !classBit || Boolean(step.classes & classBit);
}

function completedStepCount(steps: ChainStep[], completed: Set<number>): number {
  let count = 0;
  for (const step of steps) {
    if (completed.has(step.id)) {
      count += 1;
    }
  }
  return count;
}

export function waypointText(place: Place): string {
  if (place.x === null || place.y === null) {
    return "";
  }
  return "/way " + place.zone + " " + place.x.toFixed(1) + " " + place.y.toFixed(1);
}

export async function copyWaypoint(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    setStatus("Copied \"" + text + "\". Paste it in the game chat.", "success");
  } catch {
    setStatus(text, "info");
  }
}

export function questPlaceText(place: Place | null): string {
  if (place === null) {
    return "Quest giver unknown";
  }
  let text = "From " + place.name;
  if (place.title) {
    text += ", " + place.title;
  }
  if (place.kind === "item") {
    text = "Starts from " + place.name;
  }
  if (place.zone) {
    text += " in " + place.zone;
  }
  return text;
}

export function questPlaceMapAttributes(place: Place | null): MapAttributes {
  if (place === null || !place.zone) {
    return {};
  }
  return mapTargetAttributes(place.zone, place.x, place.y, placeForSource(place).caption);
}

export function questPlaceClasses(attributes: MapAttributes): string {
  if (hasMap(attributes)) {
    return "quest-step-place has-map";
  }
  return "quest-step-place";
}

export function questPlaceWaypoint(place: Place | null): string {
  if (place === null) {
    return "";
  }
  return waypointText(place);
}

export function questPlaceCoordinates(place: Place | null): string {
  if (place === null || place.x === null || place.y === null) {
    return "";
  }
  return "(" + place.x.toFixed(1) + ", " + place.y.toFixed(1) + ")";
}

export function isQuestieConnected(questie: QuestieDetails | null): boolean {
  return questie !== null && Boolean((questie as { reader?: unknown }).reader);
}

export function chainStepsFor(questie: QuestieDetails | null, questId: number, snapshot: Snapshot): ChainStep[] {
  if (questie === null || !isQuestieConnected(questie)) {
    return [];
  }
  return QUESTIE.questChain(questie, questId).filter(function isForCharacter(step) {
    return isChainStepForCharacter(step, snapshot);
  });
}

export function chainProgressText(steps: ChainStep[], completed: Set<number>): string {
  if (steps.length <= 1) {
    return "";
  }
  return completedStepCount(steps, completed) + " of " + steps.length + " quests in this chain done";
}

function chainStepView(step: ChainStep): ChainStepView {
  return { step: step, url: WOWHEAD_URL + "quest=" + step.id, level: " (level " + step.questLevel + ")" };
}

export function firstAvailableStep(available: ChainStep[]): ChainStepView | null {
  if (available.length === 0) {
    return null;
  }
  return chainStepView(available[0]);
}

export function chainQuestTitle(nextStep: ChainStepView | null, questName: string, questId: number): QuestTitle {
  if (nextStep !== null) {
    return { name: nextStep.step.name, url: nextStep.url, level: nextStep.level };
  }
  return { name: questName, url: WOWHEAD_URL + "quest=" + questId, level: "" };
}

export function alsoAvailableSteps(available: ChainStep[]): ChainStepView[] {
  return available.slice(1, AVAILABLE_STEPS_SHOWN).map(chainStepView);
}

export function moreStepsText(available: ChainStep[]): string {
  if (available.length <= AVAILABLE_STEPS_SHOWN) {
    return "";
  }
  return "+" + (available.length - AVAILABLE_STEPS_SHOWN) + " more you can pick up now";
}
