import { reactive } from "vue";

export type ItemDataState = "idle" | "loading" | "ready" | "failed";

const ITEM_DATA_FILES = ["data/items.js", "data/craft-products.js"];
const STAMPED_SCRIPT = "script[src*=\"data/crafting-items.js\"]";

export const itemData = reactive({ state: "idle" as ItemDataState });

function buildQuery(): string {
  const script = document.querySelector(STAMPED_SCRIPT);
  if (script === null) {
    return "";
  }
  const source = script.getAttribute("src") || "";
  const queryStart = source.indexOf("?");
  if (queryStart === -1) {
    return "";
  }
  return source.slice(queryStart);
}

function loadScript(path: string): Promise<void> {
  return new Promise(function waitForScript(resolve, reject) {
    const element = document.createElement("script");
    element.src = path + buildQuery();
    element.onload = function loaded() {
      resolve();
    };
    element.onerror = function failed() {
      reject(new Error("Could not load " + path));
    };
    document.head.appendChild(element);
  });
}

function markReady(): void {
  itemData.state = "ready";
}

function markFailed(): void {
  itemData.state = "failed";
}

export function hasItemData(): boolean {
  return Array.isArray(window.FOREVER_ITEMS);
}

export function loadItemData(): void {
  if (itemData.state !== "idle") {
    return;
  }
  if (hasItemData() && window.FOREVER_CRAFT_PRODUCTS) {
    itemData.state = "ready";
    return;
  }
  itemData.state = "loading";
  Promise.all(ITEM_DATA_FILES.map(loadScript)).then(markReady).catch(markFailed);
}
