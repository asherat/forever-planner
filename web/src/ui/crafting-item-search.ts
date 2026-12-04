import { craftingItem } from "../crafting-plan.ts";
import type { Item } from "../types.ts";
import type { SearchSuggestion } from "./crafting-page.ts";
import { craftedItemTooltip } from "./item-tooltip.ts";
import type { Tooltip } from "./upgrade-card.ts";

export function searchItemIcon(itemId: number): Item {
  return craftingItem(itemId) as unknown as Item;
}

export function chosenSearchItem(chosen: SearchSuggestion | null): Item | null {
  if (chosen === null) {
    return null;
  }
  return searchItemIcon(chosen.itemId);
}

export function searchIconClasses(chosenItem: Item | null): string {
  if (chosenItem !== null) {
    return "item-search-icon is-chosen";
  }
  return "item-search-icon";
}

export function pointedSuggestionTooltip(showsList: boolean, pointed: number, suggestions: SearchSuggestion[]): Tooltip | null {
  if (!showsList || pointed < 0 || pointed >= suggestions.length) {
    return null;
  }
  return craftedItemTooltip(suggestions[pointed].itemId);
}

export function searchOptionId(index: number): string {
  return "crafting-search-option-" + index;
}

export function activeOptionId(showsList: boolean, highlighted: number): string | undefined {
  if (!showsList || highlighted < 0) {
    return undefined;
  }
  return searchOptionId(highlighted);
}

export function searchOptionClasses(index: number, highlighted: number): string {
  if (index === highlighted) {
    return "item-search-option is-highlighted";
  }
  return "item-search-option";
}
