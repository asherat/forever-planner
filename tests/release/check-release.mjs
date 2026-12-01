import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import { CHARACTER_NAME, WOW_FILES } from "./fixtures.mjs";

const SITE_DIRECTORY = path.join(import.meta.dirname, "..", "..", "dist");
const TIMEOUT_MILLISECONDS = 20000;
const CONTENT_TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };

async function serveFile(request, response) {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const file = path.join(SITE_DIRECTORY, pathname.endsWith("/") ? pathname + "index.html" : pathname);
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

function startServer() {
  return new Promise(function listen(resolve) {
    const server = createServer(serveFile);
    server.listen(0, "127.0.0.1", function ready() {
      resolve(server);
    });
  });
}

async function seedWowFolder(files) {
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

function watchProblems(page, origin, problems) {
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

async function checkGearPage(page, origin) {
  await page.goto(origin + "/index.html");
  await page.locator("#character-name").filter({ hasText: CHARACTER_NAME }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.getByRole("heading", { name: "What to get next" }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.getByRole("heading", { name: "Your gear plan" }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
}

async function checkProfessionsPage(page, origin) {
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

async function checkCraftingPage(page, origin) {
  await page.goto(origin + "/crafting.html");
  await page.getByRole("heading", { name: "Crafting", level: 1 }).waitFor({ timeout: TIMEOUT_MILLISECONDS });
  await page.locator("#crafting-search").fill("Linen Bandage");
  await page.locator("#crafting-add-button").click();
  await page.locator(".crafting-entry").filter({ hasText: "Linen Bandage" }).first().waitFor({ timeout: TIMEOUT_MILLISECONDS });
}

function checkVersionStamp(html) {
  if (process.env.EXPECT_STAMPED_VERSION === "1" && html.includes("__VERSION__")) {
    return ["the version wasn't stamped into the page"];
  }
  return [];
}

async function runCheck(name, check, page, origin, problems) {
  try {
    await check(page, origin);
    console.log("ok   " + name);
  } catch (error) {
    problems.push(name + ": " + error.message.split("\n")[0]);
    console.log("FAIL " + name);
  }
}

async function main() {
  const server = await startServer();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, channel: process.env.CHROME ? undefined : "chrome" });
  const problems = [];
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
