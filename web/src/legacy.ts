import type { QUESTIE } from "./questie.ts";
import type { TSM } from "./tsm.ts";
import type { CountedEffect, GameRules, GuideDungeon, Item, ItemScan, ZoneGuide } from "./types.ts";
import type { Recipe } from "./crafting-plan.ts";
import type { MapZone } from "./map-popover.ts";
import type { Tools } from "./profession-guide.ts";

declare global {
  interface Window {
    TSM: typeof TSM;
    QUESTIE: typeof QUESTIE;
    GAME_RULES: GameRules;
    FOREVER_ITEMS: Item[];
    FOREVER_ITEM_SCAN?: ItemScan;
    FOREVER_ITEM_EFFECTS?: Record<string, Record<string, CountedEffect>>;
    FOREVER_CRAFTING_ITEMS: Record<string, { name: string; quality: string; icon: number | null; vendorPrice?: number; bindOnPickup?: boolean }>;
    FOREVER_RECIPES: Recipe[];
    FOREVER_RECIPE_LEVELS: Record<string, [number, number, number, number]>;
    FOREVER_RECIPE_NAMES: Record<string, string>;
    FOREVER_TOOLS: Tools;
    FOREVER_ELITE_QUEST_IDS: number[];
    FOREVER_VENDOR_LIMITS: Record<string, Record<string, number>>;
    FOREVER_STACK_SIZES?: Record<string, number>;
    FOREVER_TRAINING_COSTS?: { recipes: Record<string, number>; ranks: Record<string, Record<string, number>> };
    FOREVER_DUNGEONS: GuideDungeon[];
    ZONE_GUIDE: ZoneGuide;
    FOREVER_MAPS: { zones: Record<string, MapZone>; continents: Record<string, { uiMapId: number }> };
    FOREVER_ZONES: Record<string, string>;
    showDirectoryPicker?: (options: { id: string; mode: string }) => Promise<FileSystemDirectoryHandle>;
  }

}

export function exposeForDebugging(module: Record<string, unknown>): void {
  Object.assign(window, module);
}
