import { createServer } from "node:http";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { chromium } from "playwright-core";
import type { Browser, LaunchOptions, Page } from "playwright-core";

interface Site {
  label: string;
  directory: string;
}

interface SeedFiles {
  made: Record<string, string>;
  fromFolder: string[];
}

type PageStep = (page: Page, origin: string) => Promise<void>;

const REPOSITORY = path.join(import.meta.dirname, "..");
const USAGE = "Usage: node tools/capture-pages.ts \"<WoW folder>\" <base site folder> <branch site folder> [output folder]";
const FROZEN_TIME = "2026-12-04T12:00:00Z";
const SETTLE_MILLISECONDS = 1200;
const LOAD_TIMEOUT = 30000;
const PLAN_TIMEOUT = 60000;
const CRAFTED_ITEMS = ["Linen Bandage", "Heavy Armor Kit", "Light Leather"];
const SEED_PREFIX = "/seed/";
const FOLDER_FILES = [
  "Interface/AddOns/QuestieDB/QuestieDB_Forever.toc",
  "Interface/AddOns/QuestieDB/support/Forever/Zones/dungeons.lua",
  "Interface/AddOns/TradeSkillMaster_AppHelper/AppData.lua",
  "Interface/AddOns/TradeSkillMaster/LibTSMData/Destroy/Disenchant.lua",
  "Interface/AddOns/TradeSkillMaster/LibTSMData/Item/NonDisenchantable.lua"
];
const MADE_UP_SAVE = { "WTF/Account/Account1/SavedVariables/Upgradinator.lua": readFileSync(path.join(import.meta.dirname, "capture-save.lua"), "utf8") };
const CONTENT_TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

function isInside(child: string, parent: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function servedFile(siteDirectory: string, wowFolder: string, allowed: Set<string>, pathname: string): string | null {
  if (pathname.startsWith(SEED_PREFIX)) {
    const relative = pathname.slice(SEED_PREFIX.length);
    if (!allowed.has(relative)) {
      return null;
    }
    return path.join(wowFolder, relative);
  }
  let requested = pathname;
  if (pathname.endsWith("/")) {
    requested = pathname + "index.html";
  }
  const file = path.join(siteDirectory, requested);
  if (!isInside(file, siteDirectory)) {
    return null;
  }
  return file;
}

function startServer(siteDirectory: string, wowFolder: string, allowed: Set<string>): Promise<Server> {
  async function serveFile(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    const file = servedFile(siteDirectory, wowFolder, allowed, pathname);
    if (file === null) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": CONTENT_TYPES[path.extname(file)] || "text/plain" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  }
  return new Promise(function listen(resolve) {
    const server = createServer(serveFile);
    server.listen(0, "127.0.0.1", function ready() {
      resolve(server);
    });
  });
}

async function seedWowFolder(input: SeedFiles): Promise<void> {
  const opfs = await navigator.storage.getDirectory();
  const root = await opfs.getDirectoryHandle("World of Warcraft", { create: true });
  async function put(filePath: string, body: Blob | string): Promise<void> {
    const parts = filePath.split("/");
    let directory = root;
    for (const part of parts.slice(0, -1)) {
      directory = await directory.getDirectoryHandle(part, { create: true });
    }
    const writable = await (await directory.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
    await writable.write(body);
    await writable.close();
  }
  for (const filePath of Object.keys(input.made)) {
    await put(filePath, input.made[filePath]);
  }
  for (const filePath of input.fromFolder) {
    const answer = await fetch("/seed/" + filePath);
    if (answer.ok) {
      await put(filePath, await answer.blob());
    }
  }
  await new Promise(function storeHandle(resolve, reject) {
    const request = indexedDB.open("foreverPlannerFiles", 1);
    request.onupgradeneeded = function createStore() {
      request.result.createObjectStore("handles");
    };
    request.onsuccess = function opened() {
      const transaction = request.result.transaction("handles", "readwrite");
      transaction.objectStore("handles").put(root, "wowFolder");
      transaction.oncomplete = resolve;
      transaction.onerror = reject;
    };
    request.onerror = reject;
  });
}

function pageHtml(): string {
  return document.body.innerHTML.replace(/ data-v-[a-z0-9]+=""/g, "");
}

function oneTagPerLine(html: string): string {
  return html.split("><").join(">\n<") + "\n";
}

async function capture(page: Page, folder: string, name: string): Promise<void> {
  await page.waitForTimeout(SETTLE_MILLISECONDS);
  await writeFile(path.join(folder, name + ".html"), oneTagPerLine(await page.evaluate(pageHtml)), "utf8");
}

async function gearPage(page: Page, origin: string, folder: string, seed: SeedFiles): Promise<void> {
  await page.goto(origin + "/index.html");
  await capture(page, folder, "01-gear-first-visit");
  await page.evaluate(seedWowFolder, seed);
  await page.reload();
  await page.locator("#character-name").waitFor({ timeout: LOAD_TIMEOUT });
  await capture(page, folder, "02-gear-loaded");
  await page.locator("#priority-list .pick-toggle").first().click();
  await page.locator("#priority-list .pick-toggle").nth(3).click();
  await capture(page, folder, "03-gear-two-picks");
  await page.locator("#lookahead-input").fill("6");
  await page.locator("#lookahead-input").dispatchEvent("change");
  await capture(page, folder, "04-gear-lookahead-6");
  await page.locator("#settings-button").click();
  await capture(page, folder, "05-gear-settings");
}

async function professionsPage(page: Page, origin: string, folder: string): Promise<void> {
  await page.goto(origin + "/professions.html");
  const makePlan = page.getByRole("button", { name: /Make/ }).first();
  await makePlan.waitFor({ timeout: LOAD_TIMEOUT });
  await capture(page, folder, "06-professions-loaded");
  await makePlan.click();
  await page.locator(".guide-stage h2").first().waitFor({ timeout: PLAN_TIMEOUT });
  await capture(page, folder, "07-professions-plan");
  await page.locator(".guide-tabs [role=tab]").nth(1).click();
  await page.locator(".guide-stage h2").first().waitFor({ timeout: PLAN_TIMEOUT });
  await capture(page, folder, "08-professions-profit");
}

async function craftingPage(page: Page, origin: string, folder: string): Promise<void> {
  await page.goto(origin + "/crafting.html");
  await page.locator("#crafting-search").waitFor();
  for (const name of CRAFTED_ITEMS) {
    await page.locator("#crafting-search").fill(name);
    await page.locator("#crafting-add-button").click();
    await page.waitForTimeout(SETTLE_MILLISECONDS / 2);
  }
  await capture(page, folder, "09-crafting-list");
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message.split("\n")[0];
  }
  return String(error);
}

async function captureSite(browser: Browser, site: Site, wowFolder: string, outputFolder: string, seed: SeedFiles): Promise<string[]> {
  const folder = path.join(outputFolder, site.label);
  await mkdir(folder, { recursive: true });
  const server = await startServer(site.directory, wowFolder, new Set(seed.fromFolder));
  const address = server.address() as { port: number };
  const origin = "http://127.0.0.1:" + address.port;
  const problems: string[] = [];
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(FROZEN_TIME));
    page.on("pageerror", function pageError(error) {
      problems.push(site.label + ": page error: " + error.message);
    });
    const steps: PageStep[] = [
      function gear(stepPage, stepOrigin) { return gearPage(stepPage, stepOrigin, folder, seed); },
      function professions(stepPage, stepOrigin) { return professionsPage(stepPage, stepOrigin, folder); },
      function crafting(stepPage, stepOrigin) { return craftingPage(stepPage, stepOrigin, folder); }
    ];
    for (const step of steps) {
      try {
        await step(page, origin);
      } catch (error) {
        problems.push(site.label + ": " + step.name + " page: " + describeError(error));
      }
    }
  } finally {
    await context.close();
    server.close();
  }
  return problems;
}

async function capturedNames(folder: string): Promise<string[]> {
  return (await readdir(folder)).filter(function isCapture(name) { return name.endsWith(".html"); }).sort();
}

async function differences(outputFolder: string, sites: Site[]): Promise<string[]> {
  const lines: string[] = [];
  const names = new Set((await capturedNames(path.join(outputFolder, sites[0].label))).concat(await capturedNames(path.join(outputFolder, sites[1].label))));
  for (const name of Array.from(names).sort()) {
    let other = "";
    try {
      other = await readFile(path.join(outputFolder, sites[1].label, name), "utf8");
    } catch {
      lines.push("missing " + name + " in " + sites[1].label);
      continue;
    }
    let first = "";
    try {
      first = await readFile(path.join(outputFolder, sites[0].label, name), "utf8");
    } catch {
      lines.push("missing " + name + " in " + sites[0].label);
      continue;
    }
    if (first === other) {
      lines.push("same    " + name);
    } else {
      lines.push("differs " + name);
    }
  }
  return lines;
}

function launchOptions(): LaunchOptions {
  if (process.env.CHROME) {
    return { executablePath: process.env.CHROME };
  }
  return { channel: "chrome" };
}

async function main(): Promise<void> {
  const [wowFolder, baseSite, branchSite] = process.argv.slice(2);
  const outputFolder = path.resolve(process.argv[5] || path.join(os.tmpdir(), "upgradinator-captures"));
  if (!wowFolder || !baseSite || !branchSite) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  if (isInside(outputFolder, REPOSITORY)) {
    console.error("The captures hold data from your WoW folder: write them outside the repository.");
    process.exitCode = 1;
    return;
  }
  const sites: Site[] = [{ label: "base", directory: path.resolve(baseSite) }, { label: "branch", directory: path.resolve(branchSite) }];
  const seed: SeedFiles = { made: MADE_UP_SAVE, fromFolder: FOLDER_FILES };
  const browser = await chromium.launch(launchOptions());
  const problems: string[] = [];
  try {
    for (const site of sites) {
      problems.push(...await captureSite(browser, site, wowFolder, outputFolder, seed));
    }
  } finally {
    await browser.close();
  }
  console.log((await differences(outputFolder, sites)).join("\n"));
  console.log("\nCaptures in " + outputFolder);
  if (problems.length > 0) {
    console.error("\n" + problems.join("\n"));
    process.exitCode = 1;
  }
}

if (import.meta.main) {
  await main();
}
