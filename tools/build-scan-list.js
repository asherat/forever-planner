const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const ITEMS_FILE = path.join(ROOT, "web", "public", "data", "items.js");
const OUTPUT_FILE = path.join(ROOT, "addons", "ForeverPlannerScanner", "ScanList.lua");
const ITEMS_PER_LINE = 20;

function plannerItems() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(ITEMS_FILE, "utf8"), context);
  return context.window.FOREVER_ITEMS;
}

function isFromSimulator(item) {
  return item.fromSimulator === true;
}

function idOf(item) {
  return item.id;
}

function byNumber(first, second) {
  return first - second;
}

function luaLines(ids) {
  const lines = [];
  for (let start = 0; start < ids.length; start += ITEMS_PER_LINE) {
    lines.push("    " + ids.slice(start, start + ITEMS_PER_LINE).join(", ") + ",");
  }
  return lines;
}

function main() {
  const ids = plannerItems().filter(isFromSimulator).map(idOf).sort(byNumber);
  const lines = ["ForeverPlannerScanList = {", "  items = {"].concat(luaLines(ids), ["  }", "}", ""]);
  fs.writeFileSync(OUTPUT_FILE, lines.join("\r\n"));
  console.error("Wrote " + ids.length + " items to " + path.relative(ROOT, OUTPUT_FILE));
}

main();
