import { ref } from "vue";
import "../legacy.ts";
import { crafting } from "./crafting-settings.ts";
import { availableScopes, currentPriceScope, scopeKey } from "./price-scope.ts";
import { saveCraftingList } from "./crafting-settings.ts";
import { inventoryStatusText, questieStatusText, readWowFolder, tsmStatusText } from "../folder-data.ts";
import { setStatus, state } from "../state.ts";
import { shortDateTime } from "../dates.ts";
import { WOW_FOLDER } from "../wow-folder.ts";

export const isReading = ref(false);

let afterFolderRead: (() => void) | null = null;

export function useAfterFolderRead(callback: () => void): void {
  afterFolderRead = callback;
}

function folderWasRead(): void {
  if (afterFolderRead !== null) {
    afterFolderRead();
  }
}

function dataStatusText(): string {
  if (!state.wowFolderConnected) {
    return "Connect your WoW folder for prices, vendor info and your characters' materials.";
  }
  return [tsmStatusText(), inventoryStatusText(), questieStatusText()].join(" ");
}

export interface DataStatusView {
  text: string;
  title: string;
  isProblem: boolean;
}

export function dataStatusView(): DataStatusView {
  const full = dataStatusText();
  if (!state.wowFolderConnected || state.tsm === null || state.tsm.scope === null) {
    return { text: full, title: "", isProblem: true };
  }
  return { text: "Prices from " + shortDateTime(state.tsm.downloadedAt), title: full, isProblem: false };
}

export interface ScopeOption {
  key: string;
  label: string;
}

export function scopeOptions(): ScopeOption[] {
  return availableScopes().map(function optionFor(scope) {
    return { key: scopeKey(scope.ruleset, scope.faction), label: scope.ruleset + " · " + scope.faction };
  });
}

export function currentScopeKey(): string {
  const current = currentPriceScope();
  return scopeKey(current.ruleset, current.faction);
}

export async function refreshFolderData(): Promise<void> {
  isReading.value = true;
  try {
    setStatus("Reading your WoW folder…", "info");
    await readWowFolder(true);
    folderWasRead();
    setStatus("Prices and bags updated.", "success");
  } catch (error) {
    setStatus((error as Error).message, "error");
  } finally {
    isReading.value = false;
  }
}

export async function connectFolder(): Promise<void> {
  if (!window.showDirectoryPicker) {
    setStatus("This browser can't read local folders. Use Chrome.", "error");
    return;
  }
  try {
    const folder = await window.showDirectoryPicker({ id: "wow-folder", mode: "read" });
    if ((await WOW_FOLDER.addonsDirectory(folder)) === null) {
      setStatus("That folder has no Interface/AddOns inside. Pick your World of Warcraft or _forever_ folder.", "error");
      return;
    }
    await WOW_FOLDER.storeHandle(WOW_FOLDER.folderKey, folder);
    await refreshFolderData();
  } catch (error) {
    if ((error as Error).name !== "AbortError") {
      setStatus((error as Error).message, "error");
    }
  }
}

export function chooseScope(key: string): void {
  crafting.list.scope = key;
  saveCraftingList();
  refreshFolderData();
}
