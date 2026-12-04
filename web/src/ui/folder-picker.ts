import "../legacy.ts";
import { setStatus, state } from "../state.ts";
import { WOW_FOLDER } from "../wow-folder.ts";

export function canReadFolders(): boolean {
  return typeof window.showDirectoryPicker === "function";
}

export async function pickWowFolder(): Promise<boolean> {
  if (!window.showDirectoryPicker) {
    setStatus("This browser can't read local folders. Use Chrome or Edge.", "error");
    return false;
  }
  const folder = await window.showDirectoryPicker({ id: "wow-folder", mode: "read" });
  if (!(await WOW_FOLDER.isGameFolder(folder))) {
    state.folderCheck = { isGameFolder: false, addons: [] };
    setStatus("That isn't the World of Warcraft folder. Pick the one that holds _forever_.", "error");
    return false;
  }
  await WOW_FOLDER.storeHandle(WOW_FOLDER.folderKey, folder);
  return true;
}
