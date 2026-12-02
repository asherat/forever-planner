import { shortDateTime } from "../dates.ts";
import { formatMoney } from "../prices.ts";
import { activeSpec, specLabel } from "../scoring.ts";
import type { Character, Snapshot } from "../types.ts";
import { portraitView } from "./portrait.ts";
import type { PortraitView } from "./portrait.ts";

export interface CharacterHeader {
  name: string;
  meta: string;
  specs: string;
  faction: string;
  portrait: PortraitView;
}

function goldSuffix(snapshot: Snapshot): string {
  if (typeof snapshot.money !== "number") {
    return "";
  }
  return " · " + formatMoney(snapshot.money);
}

export function characterHeader(character: Character, snapshot: Snapshot): CharacterHeader {
  return {
    name: character.displayName,
    meta: "Level " + snapshot.level + " " + snapshot.raceName + " " + snapshot.className + " · " + snapshot.faction + " · " + snapshot.ruleset + goldSuffix(snapshot),
    specs: "Comparing for " + specLabel(activeSpec(character, snapshot)) + " · gear as the addon saved it on " + shortDateTime(snapshot.lastLogout as number),
    faction: String(snapshot.factionType || "").toLowerCase(),
    portrait: portraitView(snapshot)
  };
}
