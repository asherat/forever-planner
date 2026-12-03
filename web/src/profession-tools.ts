import "./legacy.ts";
import { marketCost } from "./crafting-plan.ts";
import type { Recipe, Supply } from "./crafting-plan.ts";

export interface ToolCategory {
  name: string;
  type: number;
  mask: number;
  itemId: number | null;
}

export interface Tools {
  categories: Record<string, ToolCategory>;
  items: Record<string, number>;
}

export function toolCategory(categoryId: number): ToolCategory {
  return window.FOREVER_TOOLS.categories[categoryId];
}

export function toolCategoryOfItem(itemId: number): number | undefined {
  return window.FOREVER_TOOLS.items[itemId];
}

export function isToolItem(itemId: number): boolean {
  return toolCategoryOfItem(itemId) !== undefined;
}

function toolCovers(have: number, need: number): boolean {
  const owned = toolCategory(have);
  const wanted = toolCategory(need);
  return owned.type === wanted.type && (owned.mask & wanted.mask) === wanted.mask;
}

export function missingTools(recipe: Recipe, obtained: number[]): number[] {
  return (recipe.tools || []).filter(function isMissing(need) {
    return !obtained.some(function covers(have) {
      return toolCovers(have, need);
    });
  });
}

function toolCost(categoryId: number, supply: Supply): number | null {
  const itemId = toolCategory(categoryId).itemId;
  if (itemId === null) {
    return null;
  }
  return marketCost(itemId, supply);
}

export function missingToolsCost(recipe: Recipe, obtained: number[], supply: Supply): number | null {
  let total = 0;
  for (const need of missingTools(recipe, obtained)) {
    const price = toolCost(need, supply);
    if (price === null) {
      return null;
    }
    total += price;
  }
  return total;
}
