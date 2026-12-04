import "../legacy.ts";
import { iconUrlForItem, unknownIconUrl } from "../prices.ts";
import type { Item } from "../types.ts";

export function itemIconUrl(item: Item, failedUrl: string): string {
  const url = iconUrlForItem(item);
  if (url === failedUrl) {
    return unknownIconUrl();
  }
  return url;
}
