const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { chromium } = require("playwright-core");
const { ROOT, latestBuild, wait, wagoTable } = require("./wago.js");

const CACHE_DIRECTORY = path.join(ROOT, "data", "cache", "wowhead");
const DATA_DIRECTORY = path.join(ROOT, "web", "public", "data");
const OUTPUT_FILE = path.join(DATA_DIRECTORY, "vendor-stock.js");
const WOWHEAD_URL = "https://www.wowhead.com/forever/";
const SOLD_BY_A_VENDOR = "92;1;0";
const WOWHEAD_LIST_LIMIT = 1000;
const PAGE_TIMEOUT_MILLISECONDS = 60000;
const LIST_TIMEOUT_MILLISECONDS = 20000;
const PAGE_PAUSE_MILLISECONDS = 1500;
const RETRY_PAUSE_MILLISECONDS = 15000;
const MAX_ATTEMPTS = 4;
const BROWSER_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";
const CACHE_DAYS = 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const UNLIMITED = -1;
const CAN_BUY = 1;
const FACTIONS = [["A", 0], ["H", 1]];

function isFresh(file) {
  return fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * DAY_IN_MILLISECONDS;
}

function plannerData() {
  const context = { window: {} };
  vm.createContext(context);
  for (const name of ["recipes.js", "tools.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DATA_DIRECTORY, name), "utf8"), context);
  }
  return context.window;
}

function buyableItemIds(planner) {
  const itemIds = new Set();
  for (const recipe of planner.FOREVER_RECIPES) {
    for (const reagent of recipe.reagents) {
      itemIds.add(reagent[0]);
    }
    if (recipe.teachingItemId) {
      itemIds.add(recipe.teachingItemId);
    }
  }
  for (const itemId of Object.keys(planner.FOREVER_TOOLS.items)) {
    itemIds.add(Number(itemId));
  }
  return itemIds;
}

function hasListView(viewId) {
  const views = Object.values(window.g_listviews || {});
  for (const view of views) {
    if (view.id === viewId) {
      return true;
    }
  }
  return document.readyState === "complete" && views.length > 0;
}

function listRows(viewId) {
  const views = Object.values(window.g_listviews || {});
  for (const view of views) {
    if (view.id === viewId) {
      return view.data.map(function rowOf(row) {
        return { id: row.id, stock: row.stock, react: row.react };
      });
    }
  }
  return [];
}

async function cachedList(browser, file, url, viewId) {
  if (isFresh(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await downloadList(browser, file, url, viewId);
    } catch (error) {
      console.error("Attempt " + attempt + " failed for " + url + ": " + error.message.split("\n")[0]);
      await wait(RETRY_PAUSE_MILLISECONDS * attempt);
    }
  }
  return downloadList(browser, file, url, viewId);
}

async function downloadList(browser, file, url, viewId) {
  const page = await browser.newPage({ userAgent: BROWSER_USER_AGENT });
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT_MILLISECONDS });
    await page.waitForFunction(hasListView, viewId, { timeout: LIST_TIMEOUT_MILLISECONDS });
    const rows = await page.evaluate(listRows, viewId);
    fs.mkdirSync(CACHE_DIRECTORY, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(rows));
    await wait(PAGE_PAUSE_MILLISECONDS);
    return rows;
  } finally {
    await page.close();
  }
}

async function itemsByClass(itemIds) {
  const byClass = new Map();
  for (const item of await wagoTable("Item", await latestBuild())) {
    const itemId = Number(item.ID);
    if (itemIds.has(itemId)) {
      const itemClass = Number(item.ClassID);
      byClass.set(itemClass, (byClass.get(itemClass) || []).concat([itemId]));
    }
  }
  return byClass;
}

async function itemsToCheck(browser, byClass) {
  const itemIds = new Set();
  for (const itemClass of Array.from(byClass.keys()).sort()) {
    const file = path.join(CACHE_DIRECTORY, "sold-by-vendor-class-" + itemClass + ".json");
    const rows = await cachedList(browser, file, WOWHEAD_URL + "items=" + itemClass + "?filter=" + SOLD_BY_A_VENDOR, "items");
    let soldIds = rows.map(function idOf(row) {
      return row.id;
    });
    if (rows.length >= WOWHEAD_LIST_LIMIT) {
      console.error("Item class " + itemClass + " has more vendor items than Wowhead lists; checking its " + byClass.get(itemClass).length + " recipe items one by one");
      soldIds = byClass.get(itemClass);
    }
    for (const itemId of soldIds) {
      if (byClass.get(itemClass).indexOf(itemId) !== -1) {
        itemIds.add(itemId);
      }
    }
  }
  return Array.from(itemIds).sort(function byId(first, second) {
    return first - second;
  });
}

function limitFor(vendors, reactIndex) {
  let limit = null;
  for (const vendor of vendors) {
    if (!Array.isArray(vendor.react) || vendor.react[reactIndex] !== CAN_BUY) {
      continue;
    }
    if (vendor.stock === undefined || vendor.stock === null || vendor.stock === UNLIMITED) {
      return null;
    }
    limit = Math.max(limit || 0, vendor.stock);
  }
  return limit;
}

function stockLimits(vendors) {
  const limits = {};
  for (const faction of FACTIONS) {
    const limit = limitFor(vendors, faction[1]);
    if (limit !== null) {
      limits[faction[0]] = limit;
    }
  }
  return limits;
}

async function main() {
  const buyable = buyableItemIds(plannerData());
  const byClass = await itemsByClass(buyable);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const limited = {};
  try {
    const itemIds = await itemsToCheck(browser, byClass);
    console.error(itemIds.length + " recipe items are sold by vendors");
    for (let index = 0; index < itemIds.length; index += 1) {
      const itemId = itemIds[index];
      const file = path.join(CACHE_DIRECTORY, "sold-by-item-" + itemId + ".json");
      const vendors = await cachedList(browser, file, WOWHEAD_URL + "item=" + itemId, "sold-by");
      const limits = stockLimits(vendors);
      if (Object.keys(limits).length > 0) {
        limited[itemId] = limits;
      }
      if ((index + 1) % 50 === 0) {
        console.error((index + 1) + " of " + itemIds.length + " items checked");
      }
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_VENDOR_LIMITS = " + JSON.stringify(limited) + ";\n");
  console.error("Wrote " + Object.keys(limited).length + " items with only limited vendor stock to " + path.relative(ROOT, OUTPUT_FILE));
}

main();
