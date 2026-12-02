import "./legacy.ts";
import { ADDON_SAVED_VARIABLES_FILE, newestAddonCharacters, parseAddonSave, rememberAddonCharacters } from "./addon.ts";
import type { AddonCharacter } from "./addon.ts";
import { shortDateTime } from "./dates.ts";
import type { Inventory, InventoryCharacter } from "./crafting-plan.ts";
import { QUESTIE } from "./questie.ts";
import type { QuestieDetails } from "./questie.ts";
import { state } from "./state.ts";
import { TSM } from "./tsm.ts";
import type { AccountFile } from "./wow-folder.ts";
import { WOW_FOLDER } from "./wow-folder.ts";

type FolderReader = (folder: FileSystemDirectoryHandle) => Promise<void>;

export interface FolderScope {
  currentPriceScope(): { ruleset: string; faction: string };
  questieItemIds(): number[];
  questieQuestIds(): number[];
}

let pageScope: FolderScope = {
  currentPriceScope: function noScope() {
    return { ruleset: "", faction: "" };
  },
  questieItemIds: function noItems() {
    return [];
  },
  questieQuestIds: function noQuests() {
    return [];
  }
};

export function useFolderScope(scope: FolderScope): void {
  pageScope = scope;
}

async function readQuestieFile(folder: FileSystemDirectoryHandle): Promise<void> {
  const questieFile = await WOW_FOLDER.readAddonFile(folder, QUESTIE.addonName, QUESTIE.fileName);
  if (questieFile === null) {
    state.questie = null;
    return;
  }
  if (state.questie !== null && state.questie.modifiedAt === questieFile.modifiedAt) {
    return;
  }
  const details = QUESTIE.buildDetails(questieFile.text, pageScope.questieItemIds(), window.FOREVER_ZONES, pageScope.questieQuestIds(), window.FOREVER_NPC_ZONES) as QuestieDetails;
  details.modifiedAt = questieFile.modifiedAt;
  details.dungeonEntrances = {};
  const dungeonFile = await WOW_FOLDER.readAddonFile(folder, QUESTIE.addonName, QUESTIE.dungeonFile);
  if (dungeonFile !== null) {
    details.dungeonEntrances = QUESTIE.parseDungeonEntrances(dungeonFile.text, window.FOREVER_ZONES);
  }
  state.questie = details;
}

async function readTsmFromFolder(folder: FileSystemDirectoryHandle): Promise<void> {
  const tsmFile = await WOW_FOLDER.readAddonFile(folder, TSM.addonName, TSM.fileName);
  if (tsmFile === null) {
    state.tsm = null;
    return;
  }
  const scope = pageScope.currentPriceScope();
  state.tsm = TSM.readPrices(tsmFile.text, scope.ruleset, scope.faction);
}

async function readDisenchantFromFolder(folder: FileSystemDirectoryHandle): Promise<void> {
  const disenchantFile = await WOW_FOLDER.readAddonFile(folder, TSM.mainAddonName, TSM.disenchantFile);
  if (disenchantFile === null) {
    state.disenchant = null;
    return;
  }
  const excludedFile = await WOW_FOLDER.readAddonFile(folder, TSM.mainAddonName, TSM.nonDisenchantableFile);
  let excludedText = "";
  if (excludedFile !== null) {
    excludedText = excludedFile.text;
  }
  state.disenchant = TSM.readDisenchanting(disenchantFile.text, excludedText);
}

async function readLegacyTsmFile(askPermission: boolean): Promise<void> {
  const handle = await WOW_FOLDER.loadHandle(WOW_FOLDER.legacyTsmFileKey);
  if (handle === null || !(await WOW_FOLDER.ensureReadPermission(handle, askPermission))) {
    state.tsm = null;
    return;
  }
  const file = await (handle as FileSystemFileHandle).getFile();
  const scope = pageScope.currentPriceScope();
  state.tsm = TSM.readPrices(await file.text(), scope.ruleset, scope.faction);
}

function compareAccountFiles(first: AccountFile, second: AccountFile): number {
  return first.account.localeCompare(second.account);
}

async function readInventoryFromFolder(folder: FileSystemDirectoryHandle): Promise<void> {
  const files = await WOW_FOLDER.readSavedVariablesFiles(folder, TSM.savedVariablesFile);
  if (files.length === 0) {
    state.inventory = null;
    return;
  }
  const characters: Record<string, InventoryCharacter> = {};
  let newest = 0;
  files.sort(compareAccountFiles);
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const accountCharacters: Record<string, InventoryCharacter> = TSM.parseInventory(file.text);
    for (const name of Object.keys(accountCharacters)) {
      accountCharacters[name].account = "Account " + (index + 1);
    }
    Object.assign(characters, accountCharacters);
    if (file.modifiedAt > newest) {
      newest = file.modifiedAt;
    }
  }
  const inventory: Inventory = { characters: characters, modifiedAt: newest, accountCount: files.length };
  state.inventory = inventory;
}

async function readAddonFromFolder(folder: FileSystemDirectoryHandle): Promise<void> {
  const files = await WOW_FOLDER.readSavedVariablesFiles(folder, ADDON_SAVED_VARIABLES_FILE);
  let characters: AddonCharacter[] = [];
  for (const file of files) {
    characters = characters.concat(parseAddonSave(file.text));
  }
  if (characters.length === 0) {
    rememberAddonCharacters(null);
  } else {
    rememberAddonCharacters(newestAddonCharacters(characters));
  }
}

async function readFolderSource(sourceKey: string, reader: FolderReader, folder: FileSystemDirectoryHandle): Promise<void> {
  try {
    await reader(folder);
  } catch (error) {
    state.folderErrors[sourceKey] = (error as Error).message;
    if (sourceKey === "questie") {
      state.questie = null;
    } else if (sourceKey === "tsm") {
      state.tsm = null;
    } else if (sourceKey === "disenchant") {
      state.disenchant = null;
    } else if (sourceKey === "addon") {
      return;
    } else {
      state.inventory = null;
    }
  }
}

export function forgetAddonCharacters(): void {
  rememberAddonCharacters(null);
}

export async function readWowFolder(askPermission: boolean): Promise<void> {
  const folder = await WOW_FOLDER.loadHandle(WOW_FOLDER.folderKey);
  if (folder === null) {
    state.wowFolderConnected = false;
    state.questie = null;
    forgetAddonCharacters();
    await readLegacyTsmFile(askPermission);
    return;
  }
  if (!(await WOW_FOLDER.ensureReadPermission(folder, askPermission))) {
    state.wowFolderConnected = false;
    return;
  }
  const directory = folder as FileSystemDirectoryHandle;
  state.wowFolderConnected = true;
  state.folderErrors = {};
  await readFolderSource("addon", readAddonFromFolder, directory);
  await readFolderSource("questie", readQuestieFile, directory);
  await readFolderSource("tsm", readTsmFromFolder, directory);
  await readFolderSource("disenchant", readDisenchantFromFolder, directory);
  await readFolderSource("inventory", readInventoryFromFolder, directory);
}

function folderErrorText(sourceKey: string): string {
  if (state.folderErrors && state.folderErrors[sourceKey]) {
    return " (could not read it: " + state.folderErrors[sourceKey] + ")";
  }
  return "";
}

export function questieStatusText(): string {
  if (state.questie === null) {
    return "Questie: not found. Install Questie for item sources." + folderErrorText("questie");
  }
  return "Questie " + state.questie.version + ": sources for " + Object.keys(state.questie.items).length + " items.";
}

export function inventoryStatusText(): string {
  if (state.inventory === null) {
    return "Inventory: not found. TSM saves it when a character logs out." + folderErrorText("inventory");
  }
  return "Inventory: " + Object.keys(state.inventory.characters).length + " characters, saved " + shortDateTime(state.inventory.modifiedAt) + ".";
}

export function addonStatusText(): string {
  if (state.addonCharacters === null) {
    return "Forever Planner addon: no saves yet. Install it and play a character." + folderErrorText("addon");
  }
  let newest = 0;
  for (const character of state.addonCharacters) {
    newest = Math.max(newest, character.savedAt);
  }
  let count = state.addonCharacters.length + " characters";
  if (state.addonCharacters.length === 1) {
    count = "1 character";
  }
  return "Forever Planner addon: " + count + ", saved " + shortDateTime(newest) + ".";
}

export function tsmStatusText(): string {
  if (state.tsm === null) {
    return "TSM prices: not found. Install the TSM desktop app for auction prices." + folderErrorText("tsm");
  }
  if (state.tsm.scope === null) {
    const wanted = pageScope.currentPriceScope();
    return "TSM prices: none for the " + wanted.ruleset + " " + wanted.faction + " auction house. Add it in the TSM desktop app.";
  }
  return "TSM prices: " + state.tsm.scope + " auction house, from " + shortDateTime(state.tsm.downloadedAt) + ".";
}
