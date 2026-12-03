import { NEWEST_ADDON_VERSION, isOlderVersion } from "../addon.ts";
import { state } from "../state.ts";
import { ADDON_DOWNLOAD_URL } from "./portrait.ts";

const FIRST_UPGRADINATOR_VERSION = "0.4.0";

export interface AddonNoticeView {
  versions: string;
  downloadUrl: string;
  isRenamed: boolean;
}

function versionsText(installed: string): string {
  if (installed === "") {
    return "(the newest is " + NEWEST_ADDON_VERSION + ")";
  }
  return "(" + installed + "; the newest is " + NEWEST_ADDON_VERSION + ")";
}

export function addonNotice(): AddonNoticeView | null {
  const installed = state.addonVersion;
  if (installed === null || !isOlderVersion(installed, NEWEST_ADDON_VERSION)) {
    return null;
  }
  return { versions: versionsText(installed), downloadUrl: ADDON_DOWNLOAD_URL, isRenamed: isOlderVersion(installed, FIRST_UPGRADINATOR_VERSION) };
}
