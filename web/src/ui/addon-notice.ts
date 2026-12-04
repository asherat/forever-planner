import { NEWEST_ADDON_VERSION, isOlderVersion } from "../addon.ts";
import { state } from "../state.ts";
import { UNREADABLE_SAVE } from "../folder-data.ts";
import { ADDON_DOWNLOAD_URL } from "./portrait.ts";

export interface AddonNoticeView {
  versions: string;
  downloadUrl: string;
}

function versionsText(installed: string): string {
  if (installed === "") {
    return "(the newest is " + NEWEST_ADDON_VERSION + ")";
  }
  return "(" + installed + "; the newest is " + NEWEST_ADDON_VERSION + ")";
}

export function hasUnreadableSave(): boolean {
  return state.folderErrors.addon === UNREADABLE_SAVE;
}

export function addonNotice(): AddonNoticeView | null {
  const installed = state.addonVersion;
  if (installed === null || !isOlderVersion(installed, NEWEST_ADDON_VERSION)) {
    return null;
  }
  return { versions: versionsText(installed), downloadUrl: ADDON_DOWNLOAD_URL };
}
