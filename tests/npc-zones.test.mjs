import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { npcZones } = createRequire(import.meta.url)("../tools/build-npc-zones.js");

test("keeps each simulator creature's zone and leaves out creatures without one", () => {
  const database = { npcs: [{ id: 9018, name: "High Interrogator Gerstahn ", zoneId: 1584 }, { id: 7228, name: "Ironaya", zoneId: 1337 }, { id: 1, name: "Nowhere", zoneId: 0 }] };
  assert.deepEqual(npcZones(database), { 9018: 1584, 7228: 1337 });
  assert.deepEqual(npcZones({}), {});
});
