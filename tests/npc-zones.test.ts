import test from "node:test";
import assert from "node:assert/strict";

import { npcZones } from "../tools/build-npc-zones.ts";

test("keeps each simulator creature's zone and leaves out creatures without one", function keepsEachSimulatorCreatureS() {
  const database = { items: [], npcs: [{ id: 9018, name: "High Interrogator Gerstahn ", zoneId: 1584 }, { id: 7228, name: "Ironaya", zoneId: 1337 }, { id: 1, name: "Nowhere", zoneId: 0 }] };
  assert.deepEqual(npcZones(database), { 9018: 1584, 7228: 1337 });
  assert.deepEqual(npcZones({ items: [] }), {});
});
