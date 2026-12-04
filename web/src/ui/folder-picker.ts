import "../legacy.ts";
import { setStatus } from "../state.ts";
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
  if ((await WOW_FOLDER.addonsDirectory(folder)) === null) {
    setStatus("That folder has no Interface/AddOns inside. Pick your World of Warcraft or _forever_ folder.", "error");
    return false;
  }
  await WOW_FOLDER.storeHandle(WOW_FOLDER.folderKey, folder);
  return true;
}
