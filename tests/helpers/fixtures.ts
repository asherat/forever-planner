import type { QuestieDetails } from "../../web/src/questie.ts";
import type { TsmPrices } from "../../web/src/tsm.ts";
import type { ItemSource, QuestieItemDetail } from "../../web/src/types.ts";

export function tsmPrices(fields: Partial<TsmPrices>): TsmPrices {
  return Object.assign({ prices: {}, scope: null, downloadedAt: 0 }, fields);
}

export function questieItem(sources: ItemSource[], fields?: Partial<QuestieItemDetail>): QuestieItemDetail {
  return Object.assign({ sources: sources, quests: [], vendorFaction: null }, fields);
}

export function questieDetails(fields: Partial<QuestieDetails>): QuestieDetails {
  return Object.assign({ version: "test", items: {}, quests: {}, reader: { entries: new Map(), cache: new Map(), npcZones: {} }, zones: {} }, fields);
}
