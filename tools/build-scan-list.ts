import fs from "node:fs";
import path from "node:path";
import type { Item } from "../web/src/types.ts";
import { ROOT } from "./wago.ts";
import { publicData } from "./public-data.ts";

const OUTPUT_FILE = path.join(ROOT, "addons", "ForeverPlannerScanner", "ScanList.lua");
const ITEMS_PER_LINE = 20;

function isFromSimulator(item: Item): boolean {
  return item.fromSimulator === true;
}

function idOf(item: Item): number {
  return item.id;
}

function byNumber(first: number, second: number): number {
  return first - second;
}

function luaLines(ids: number[]): string[] {
  const lines: string[] = [];
  for (let start = 0; start < ids.length; start += ITEMS_PER_LINE) {
    lines.push("    " + ids.slice(start, start + ITEMS_PER_LINE).join(", ") + ",");
  }
  return lines;
}

function main(): void {
  const ids = publicData("items.js", "FOREVER_ITEMS").filter(isFromSimulator).map(idOf).sort(byNumber);
  const lines = ["ForeverPlannerScanList = {", "  items = {"].concat(luaLines(ids), ["  }", "}", ""]);
  fs.writeFileSync(OUTPUT_FILE, lines.join("\r\n"));
  console.error("Wrote " + ids.length + " items to " + path.relative(ROOT, OUTPUT_FILE));
}

main();
