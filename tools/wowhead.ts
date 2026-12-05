import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";
import { ROOT, wait } from "./wago.ts";

export interface ListRow {
  id: number;
  stock?: number | null;
  react?: number[];
}

export interface OpenBrowser {
  browser: Browser | null;
}

interface WowheadWindow {
  g_listviews?: Record<string, { id: string; data: ListRow[] }>;
}

export const WOWHEAD_CACHE_DIRECTORY = path.join(ROOT, "data", "cache", "wowhead");
export const BROWSER_USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";
const PAGE_TIMEOUT_MILLISECONDS = 60000;
const LIST_TIMEOUT_MILLISECONDS = 20000;
const PAGE_PAUSE_MILLISECONDS = 1500;
const RETRY_PAUSE_MILLISECONDS = 15000;
const MAX_ATTEMPTS = 4;
const CACHE_DAYS = 30;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export function isFresh(file: string): boolean {
  return fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_DAYS * DAY_IN_MILLISECONDS;
}

export async function browserOf(open: OpenBrowser): Promise<Browser> {
  if (open.browser === null) {
    open.browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  }
  return open.browser;
}

export async function closeBrowser(open: OpenBrowser): Promise<void> {
  if (open.browser !== null) {
    await open.browser.close();
  }
}

function hasListView(viewId: string): boolean {
  const views = Object.values((window as unknown as WowheadWindow).g_listviews || {});
  for (const view of views) {
    if (view.id === viewId) {
      return true;
    }
  }
  return document.readyState === "complete" && views.length > 0;
}

function listRows(viewId: string): ListRow[] {
  const views = Object.values((window as unknown as WowheadWindow).g_listviews || {});
  for (const view of views) {
    if (view.id === viewId) {
      return view.data.map(function rowOf(row) {
        return { id: row.id, stock: row.stock, react: row.react };
      });
    }
  }
  return [];
}

async function downloadList(open: OpenBrowser, file: string, url: string, viewId: string): Promise<ListRow[]> {
  const page = await (await browserOf(open)).newPage({ userAgent: BROWSER_USER_AGENT });
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT_MILLISECONDS });
    await page.waitForFunction(hasListView, viewId, { timeout: LIST_TIMEOUT_MILLISECONDS });
    const rows = await page.evaluate(listRows, viewId);
    fs.mkdirSync(WOWHEAD_CACHE_DIRECTORY, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(rows));
    await wait(PAGE_PAUSE_MILLISECONDS);
    return rows;
  } finally {
    await page.close();
  }
}

export async function cachedList(open: OpenBrowser, file: string, url: string, viewId: string): Promise<ListRow[]> {
  if (isFresh(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await downloadList(open, file, url, viewId);
    } catch (error) {
      console.error("Attempt " + attempt + " failed for " + url + ": " + (error as Error).message.split("\n")[0]);
      await wait(RETRY_PAUSE_MILLISECONDS * attempt);
    }
  }
  return downloadList(open, file, url, viewId);
}
