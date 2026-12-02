const fs = require("node:fs");
const path = require("node:path");
const { ROOT } = require("./wago.js");

const BUILD_SCRIPT = path.join(ROOT, "data", "build.py");
const SIMULATOR_CACHE = path.join(ROOT, "data", "cache", "wowsims");
const USER_AGENT = "forever-planner-data-builder";

function simulatorCommit() {
  const match = fs.readFileSync(BUILD_SCRIPT, "utf8").match(/^SIMULATOR_COMMIT = "([0-9a-f]+)"/m);
  if (match === null) {
    throw new Error("No SIMULATOR_COMMIT in data/build.py");
  }
  return match[1];
}

async function simulatorDatabase() {
  const commit = simulatorCommit();
  const file = path.join(SIMULATOR_CACHE, commit, "db.json");
  if (!fs.existsSync(file)) {
    const url = "https://raw.githubusercontent.com/wowsims/forever/" + commit + "/assets/database/db.json";
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) {
      throw new Error("Download failed with " + response.status + ": " + url);
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await response.text());
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { simulatorCommit, simulatorDatabase };
