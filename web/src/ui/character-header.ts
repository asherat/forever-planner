import { shortDateTime } from "../dates.ts";
import { classIconUrl } from "../prices.ts";
import { activeSpec, specLabel } from "../scoring.ts";
import type { Character, Snapshot } from "../types.ts";
import { portraitView } from "./portrait.ts";
import type { PortraitView } from "./portrait.ts";

export interface CharacterHeader {
  name: string;
  meta: string;
  saved: string;
  spec: string;
  money: number | null;
  faction: string;
  classIcon: string;
  classRingStyle: Record<string, string>;
  portrait: PortraitView;
}

function savedText(snapshot: Snapshot): string {
  if (typeof snapshot.lastLogout !== "number") {
    return "";
  }
  return "Saved " + shortDateTime(snapshot.lastLogout);
}

function moneyOf(snapshot: Snapshot): number | null {
  if (typeof snapshot.money !== "number") {
    return null;
  }
  return snapshot.money;
}

export function characterHeader(character: Character, snapshot: Snapshot): CharacterHeader {
  const classKey = String(snapshot.className || "").toLowerCase();
  return {
    name: character.displayName,
    meta: "Level " + snapshot.level + " " + snapshot.raceName + " " + snapshot.className + " · " + snapshot.faction + " · " + snapshot.ruleset,
    saved: savedText(snapshot),
    spec: specLabel(activeSpec(character, snapshot)),
    money: moneyOf(snapshot),
    faction: String(snapshot.factionType || "").toLowerCase(),
    classIcon: classIconUrl(classKey),
    classRingStyle: { borderColor: "var(--class-" + classKey + ")" },
    portrait: portraitView(snapshot)
  };
}
