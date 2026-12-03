const fs = require("node:fs");
const path = require("node:path");
const { ROOT, latestBuild } = require("./wago.js");

const TOC_FILE = path.join(ROOT, "addons", "Upgradinator", "Upgradinator.toc");

function interfaceOfVersion(version) {
  const parts = version.split(".").map(Number);
  return parts[0] * 10000 + parts[1] * 100 + parts[2];
}

function tocInterface(text) {
  const match = /^## Interface:\s*(\d+)/m.exec(text);
  if (match === null) {
    throw new Error("The addon's .toc has no ## Interface line.");
  }
  return Number(match[1]);
}

async function main() {
  const version = await latestBuild();
  const game = interfaceOfVersion(version);
  const addon = tocInterface(fs.readFileSync(TOC_FILE, "utf8"));
  if (game !== addon) {
    console.log("::error::Forever is now " + version + " (interface " + game + "), but the Upgradinator addon is built for " + addon + ". Set ## Interface: " + game + " in addons/Upgradinator/Upgradinator.toc and publish a new addon version.");
    process.exitCode = 1;
    return;
  }
  console.log("The addon's interface " + addon + " matches Forever " + version + ".");
}

if (require.main === module) {
  main().catch(function report(error) {
    console.log("::error::Couldn't check the addon's interface: " + error.message);
    process.exitCode = 1;
  });
}

module.exports = { interfaceOfVersion, tocInterface };
