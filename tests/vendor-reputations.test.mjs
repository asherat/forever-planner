import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { vendorReputations } = createRequire(import.meta.url)("../tools/build-vendor-reputations.js");

test("keeps the standing of items whose faction is the vendor's, and the reputation faction of each vendor faction", () => {
  const items = [{ id: 19590, name: "Forest Stalker's Bracers" }, { id: 15411, name: "Mark of Fordring", reputationRequirement: { factionId: 529, tier: 5 } }, { id: 25, name: "Worn Shortsword" }];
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
