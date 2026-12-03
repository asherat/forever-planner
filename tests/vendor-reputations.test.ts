import test from "node:test";
import assert from "node:assert/strict";

import type { Item } from "../web/src/types.ts";
import { vendorReputations } from "../tools/build-vendor-reputations.ts";

function itemOf(id: number, name: string, fields?: Partial<Item>): Item {
  return Object.assign({ id: id, name: name, quality: "COMMON", slot: "FEET", itemSubclass: "Cloth", stats: {}, effects: [] }, fields);
}

test("keeps the standing of items whose faction is the vendor's, and the reputation faction of each vendor faction", function keepsTheStandingOfItems() {
  const items = [itemOf(19590, "Forest Stalker's Bracers"), itemOf(15411, "Mark of Fordring", { reputationRequirement: { factionId: 529, tier: 5 } }), itemOf(25, "Worn Shortsword")];
  const sparse = [
    { ID: "19590", MinReputation: "7", MinFactionID: "0" },
    { ID: "15411", MinReputation: "5", MinFactionID: "529" },
    { ID: "25", MinReputation: "0", MinFactionID: "0" },
    { ID: "99999", MinReputation: "6", MinFactionID: "0" }
  ];
  const templates = [{ ID: "1515", Faction: "889" }, { ID: "1514", Faction: "890" }, { ID: "35", Faction: "31" }];
  const factions = [{ ID: "889", Name_lang: "Warsong Outriders", ReputationIndex: "46" }, { ID: "890", Name_lang: "Silverwing Sentinels", ReputationIndex: "47" }, { ID: "31", Name_lang: "Friendly", ReputationIndex: "-1" }];
  assert.deepEqual(vendorReputations(items, sparse, templates, factions), {
    items: { 19590: 7 },
    templates: { 1515: [889, "Warsong Outriders"], 1514: [890, "Silverwing Sentinels"] }
  });
});
