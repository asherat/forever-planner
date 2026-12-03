import { simulatorDatabase } from "./wowsims.ts";
import type { SimulatorDatabase } from "./wowsims.ts";
import { writePublicData } from "./public-data.ts";

const OUTPUT_FILE = "npc-zones.js";

export function npcZones(database: SimulatorDatabase): Record<string, number> {
  const zones: Record<string, number> = {};
  for (const npc of database.npcs || []) {
    if (npc.id && npc.zoneId) {
      zones[npc.id] = npc.zoneId;
    }
  }
  return zones;
}

async function main(): Promise<void> {
  const zones = npcZones(await simulatorDatabase());
  writePublicData(OUTPUT_FILE, { FOREVER_NPC_ZONES: zones });
  console.log("Wrote " + Object.keys(zones).length + " creature zones to web/public/data/" + OUTPUT_FILE);
}

if (import.meta.main) {
  main().catch(function reportFailure(error) {
    console.error(error);
    process.exit(1);
  });
}
