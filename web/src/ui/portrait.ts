import { reactive } from "vue";
import { classIconUrl } from "../prices.ts";
import type { Snapshot } from "../types.ts";

export const ADDON_DOWNLOAD_URL = "https://github.com/asherat/forever-planner/tree/main/addons/ForeverPlanner";

const failedPortraits: Record<string, boolean> = reactive({});

export interface PortraitView {
  renderClass: string;
  renderStyle: Record<string, string>;
  checkUrl: string | null;
  classIcon: string;
  ringStyle: Record<string, string>;
}

export function portraitFailed(url: string): void {
  failedPortraits[url] = true;
}

export function portraitView(snapshot: Snapshot): PortraitView {
  const classKey = String(snapshot.className || "").toLowerCase();
  const url = snapshot.render;
  if (typeof url === "string" && url !== "" && !failedPortraits[url]) {
    return { renderClass: "character-render", renderStyle: { "--render-image": "url(\"" + url + "\")" }, checkUrl: url, classIcon: "", ringStyle: {} };
  }
  return { renderClass: "character-render render-missing", renderStyle: {}, checkUrl: null, classIcon: classIconUrl(classKey), ringStyle: { borderColor: "var(--class-" + classKey + ")" } };
}
