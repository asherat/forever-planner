import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { chromium } from "playwright-core";
import type { LaunchOptions, Page } from "playwright-core";
import { CHARACTER_NAME, WOW_FILES } from "./fixtures.ts";
import { SETUP_FLOWS, pickFromPrivateFolder } from "./setup-flows.ts";

const SITE_DIRECTORY = path.join(import.meta.dirname, "..", "..", "dist");
const TIMEOUT_MILLISECONDS = 20000;
const CONTENT_TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

async function serveFile(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  let requested = pathname;
  if (pathname.endsWith("/")) {
    requested = pathname + "index.html";
  }
  const file = path.join(SITE_DIRECTORY, requested);
  if (!file.startsWith(SITE_DIRECTORY)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": CONTENT_TYPES[path.extname(file)] || "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}

function startServer(): Promise<Server> {
  return new Promise(function listen(resolve) {
    const server = createServer(serveFile);
    server.listen(0, "127.0.0.1", function ready() {
      resolve(server);
    });
  });
}

async function seedWowFolder(files: Record<string, string>): Promise<void> {
  const opfs = await navigator.storage.getDirectory();
  const root = await opfs.getDirectoryHandle("World of Warcraft", { create: true });
  for (const filePath of Object.keys(files)) {
    const parts = filePath.split("/");
    let directory = root;
    for (const part of parts.slice(0, -1)) {
      directory = await directory.getDirectoryHandle(part, { create: true });
    }
    const handle = await directory.getFileHandle(parts[parts.length - 1], { create: true });
    const writable = await handle.createWritable();
    await writable.write(files[filePath]);
    await writable.close();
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

function watchProblems(page: Page, origin: string, problems: string[]): void {
  page.on("pageerror", function pageError(error) {
    problems.push("page error: " + error.message);
  });
  page.on("console", function consoleMessage(message) {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      problems.push("console error: " + message.text());
    }
  });
  page.on("response", function response(answer) {
    if (answer.url().startsWith(origin) && answer.status() >= 400) {
      problems.push("missing file: " + answer.url().slice(origin.length) + " (" + answer.status() + ")");
    }
  });
}

async function checkGearPage(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await page.locator("#character-name").filter({ hasText: CHARACTER_NAME }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.getByRole("heading", { name: "What to get next" }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.getByRole("heading", { name: "Your gear plan" }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
}

async function checkProfessionsPage(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/professions.html");
  await page.getByRole("heading", { name: "Professions", level: 1 }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  const makePlan = page.getByRole("button", { name: "Make a plan" });
  await makePlan.waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.locator("select").filter({ has: page.locator("option", { hasText: "First Aid" }) }).selectOption({ value: "First Aid" });
  await page.waitForFunction(function enabled() {
    return Array.from(document.querySelectorAll("button")).some(function isReady(button) {
      return button.textContent === "Make a plan" && !button.disabled;
    });
  }, null, { timeout: TIMEOUT_MILLISECONDS });
  await makePlan.click();
  await page.locator(".guide-stage h2").first().waitFor({ timeout: TIMEOUT_MILLISECONDS });
}

async function checkSettingsOnEveryPage(page: Page, origin: string): Promise<void> {
  for (const pageName of ["index.html", "professions.html", "crafting.html"]) {
    await page.goto(origin + "/" + pageName);
    await page.locator("#settings-button").click();
    await page.locator("#settings-dialog").getByText(CHARACTER_NAME).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  }
}

async function checkCraftingPage(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/crafting.html");
  await page.getByRole("heading", { name: "Crafting", level: 1 }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.locator("#crafting-search").fill("Linen Bandage");
  await page.locator("#crafting-add-button").click();
  await page.locator(".crafting-entry").filter({ hasText: "Linen Bandage" }).first().waitFor({ timeout: TIMEOUT_MILLISECONDS });
}

function checkVersionStamp(html: string): string[] {
  if (process.env.EXPECT_STAMPED_VERSION === "1" && html.includes("__VERSION__")) {
    return ["the version wasn't stamped into the page"];
  }
  return [];
}

type PageCheck = (page: Page, origin: string) => Promise<void>;

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message.split("\n")[0];
  }
  return String(error);
}

async function runCheck(name: string, check: PageCheck, page: Page, origin: string, problems: string[]): Promise<void> {
  try {
    await check(page, origin);
    console.log("ok   " + name);
  } catch (error) {
    problems.push(name + ": " + describeError(error));
    console.log("FAIL " + name);
  }
}

async function main(): Promise<void> {
  const server = await startServer();
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the server has no port");
  }
  const origin = "http://127.0.0.1:" + address.port;
  let launchOptions: LaunchOptions = { channel: "chrome" };
  if (process.env.CHROME) {
    launchOptions = { executablePath: process.env.CHROME };
  }
  const browser = await chromium.launch(launchOptions);
  const problems: string[] = [];
  try {
    const page = await (await browser.newContext()).newPage();
    page.setDefaultTimeout(TIMEOUT_MILLISECONDS);
    watchProblems(page, origin, problems);
    await page.goto(origin + "/index.html");
    await page.evaluate(seedWowFolder, WOW_FILES);
    await runCheck("gear page shows the addon's character", checkGearPage, page, origin, problems);
    problems.push(...checkVersionStamp(await page.content()));
    await runCheck("professions page makes a First Aid plan", checkProfessionsPage, page, origin, problems);
    await runCheck("crafting page plans a Linen Bandage", checkCraftingPage, page, origin, problems);
    await runCheck("settings open on every page", checkSettingsOnEveryPage, page, origin, problems);
    for (const flow of SETUP_FLOWS) {
      const context = await browser.newContext();
      await context.addInitScript(pickFromPrivateFolder);
      const setupPage = await context.newPage();
      setupPage.setDefaultTimeout(TIMEOUT_MILLISECONDS);
      watchProblems(setupPage, origin, problems);
      await runCheck(flow.name, flow.run, setupPage, origin, problems);
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (problems.length > 0) {
    console.error("\nRelease check failed:\n" + problems.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log("\nRelease check passed");
}

main();
