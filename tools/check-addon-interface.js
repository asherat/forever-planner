const fs = require("node:fs");
const path = require("node:path");
const { ROOT, latestBuild } = require("./wago.js");

const ADDON_FILES = {
  toc: path.join(ROOT, "addons", "Upgradinator", "Upgradinator.toc"),
  lua: path.join(ROOT, "addons", "Upgradinator", "Upgradinator.lua"),
  site: path.join(ROOT, "web", "src", "addon.ts")
};

function interfaceOfVersion(version) {
  const parts = version.split(".").map(Number);
  return parts[0] * 10000 + parts[1] * 100 + parts[2];
}

function tocField(text, field) {
  const match = new RegExp("^## " + field + ":[ \\t]*([^\\r\\n]+)", "m").exec(text);
  if (match === null) {
    throw new Error("The addon's .toc has no ## " + field + " line.");
  }
  return match[1].trim();
}

function tocInterface(text) {
  return Number(tocField(text, "Interface"));
}

function nextPatchVersion(version) {
  const parts = version.split(".").map(Number);
  parts[2] += 1;
  return parts.join(".");
}

function updatedAddonFiles(texts, game) {
  const version = nextPatchVersion(tocField(texts.toc, "Version"));
  return {
    version: version,
    toc: texts.toc.replace(/^## Interface:.*$/m, "## Interface: " + game).replace(/^## Version:.*$/m, "## Version: " + version),
    lua: texts.lua.replace(/^local ADDON_VERSION = "[^"]*"/m, "local ADDON_VERSION = \"" + version + "\""),
    site: texts.site.replace(/^export const NEWEST_ADDON_VERSION = "[^"]*";/m, "export const NEWEST_ADDON_VERSION = \"" + version + "\";")
  };
}

function readAddonFiles() {
  return {
    toc: fs.readFileSync(ADDON_FILES.toc, "utf8"),
    lua: fs.readFileSync(ADDON_FILES.lua, "utf8"),
    site: fs.readFileSync(ADDON_FILES.site, "utf8")
  };
}

function writeAddonFiles(updated) {
  fs.writeFileSync(ADDON_FILES.toc, updated.toc);
  fs.writeFileSync(ADDON_FILES.lua, updated.lua);
  fs.writeFileSync(ADDON_FILES.site, updated.site);
}

function reportOutput(lines) {
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, lines.join("\n") + "\n");
  }
}

async function main() {
  const shouldUpdate = process.argv.includes("--update");
  const build = await latestBuild();
  const game = interfaceOfVersion(build);
  const texts = readAddonFiles();
  const addon = tocInterface(texts.toc);
  if (game === addon) {
    console.log("The addon's interface " + addon + " matches Forever " + build + ".");
    reportOutput(["updated=false"]);
    return;
  }
  if (!shouldUpdate) {
    console.log("::error::Forever is now " + build + " (interface " + game + "), but the Upgradinator addon is built for " + addon + ". Run node tools/check-addon-interface.js --update and publish the new addon version.");
    process.exitCode = 1;
    return;
  }
  const updated = updatedAddonFiles(texts, game);
  writeAddonFiles(updated);
  console.log("::notice::Forever is now " + build + ": the addon is set to interface " + game + " as version " + updated.version + ". Check it once in game.");
  reportOutput(["updated=true", "version=" + updated.version, "game=" + build]);
}

if (require.main === module) {
  main().catch(function report(error) {
    console.log("::error::Couldn't check the addon's interface: " + error.message);
    process.exitCode = 1;
  });
}

module.exports = { interfaceOfVersion, tocInterface, nextPatchVersion, updatedAddonFiles };
