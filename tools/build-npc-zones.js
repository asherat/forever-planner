const fs = require("node:fs");
const path = require("node:path");
const { ROOT } = require("./wago.js");
const { simulatorDatabase } = require("./wowsims.js");

const OUTPUT_FILE = path.join(ROOT, "web", "public", "data", "npc-zones.js");

function npcZones(database) {
  const zones = {};
  for (const npc of database.npcs || []) {
    if (npc.id && npc.zoneId) {
      zones[npc.id] = npc.zoneId;
    }
  }
  return zones;
}

async function main() {
  const zones = npcZones(await simulatorDatabase());
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_NPC_ZONES = " + JSON.stringify(zones) + ";\n");
  console.log("Wrote " + Object.keys(zones).length + " creature zones to " + path.relative(ROOT, OUTPUT_FILE));
}

if (require.main === module) {
  main().catch(function reportFailure(error) {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { npcZones };
