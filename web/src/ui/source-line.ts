import "../legacy.ts";
import type { ItemSource } from "../types.ts";
import { hasMap, mapTargetAttributes } from "./map-target.ts";
import type { MapAttributes } from "./map-target.ts";
import { creatureLevelText, creatureRankText, joinDetails, questLevelText, questPrefix, sourcePlace } from "./upgrade-card.ts";
import { WOWHEAD_URL } from "../prices.ts";

export interface LinkedSource {
  prefix: string;
  url: string;
  name: string;
  suffix: string;
}

function vendorTitleText(source: ItemSource): string {
  if (source.title) {
    return ", " + String(source.title);
  }
  return "";
}

export function linkedSourceOf(source: ItemSource): LinkedSource | null {
  if (source.type === "quest") {
    return { prefix: questPrefix(source), url: WOWHEAD_URL + "quest=" + source.questId, name: String(source.quest), suffix: joinDetails([questLevelText(source), source.zone]) };
  }
  if (source.type === "vendor") {
    return { prefix: "Vendor: ", url: WOWHEAD_URL + "npc=" + source.npcId, name: String(source.npc), suffix: vendorTitleText(source) + joinDetails([source.zone]) };
  }
  if (source.type === "drop") {
    return { prefix: "Drops from ", url: WOWHEAD_URL + "npc=" + source.npcId, name: String(source.npc), suffix: joinDetails([creatureLevelText(source), creatureRankText(source.rank), source.zone]) };
  }
  return null;
}

export function sourceMapAttributes(source: ItemSource): MapAttributes {
  const place = sourcePlace(source);
  if (place === null) {
    return {};
  }
  return mapTargetAttributes(place.zone, place.x, place.y, place.caption);
}

export function sourceLineClasses(attributes: MapAttributes): string | undefined {
  if (hasMap(attributes)) {
    return "has-map";
  }
  return undefined;
}

export function sourceLineTabIndex(attributes: MapAttributes): number | undefined {
  if (hasMap(attributes)) {
    return 0;
  }
  return undefined;
}
