import { crafting, defaultCraftingList } from "../crafting-plan.ts";
import type { CraftingList } from "../crafting-plan.ts";
import { STORAGE_KEYS, readStorage, writeStorage } from "../state.ts";

export function loadCraftingList(): void {
  crafting.list = Object.assign(defaultCraftingList(), readStorage(STORAGE_KEYS.crafting, {}));
  crafting.list.entries = [];
  crafting.list.overrides = {};
}

export function saveCraftingList(): void {
  const saved: Partial<CraftingList> = Object.assign({}, crafting.list);
  delete saved.entries;
  delete saved.overrides;
  writeStorage(STORAGE_KEYS.crafting, saved);
}
