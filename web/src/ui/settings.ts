import { reactive } from "vue";
import "../legacy.ts";
import { characterSpecs, specLabel } from "../scoring.ts";
import { clampedLookahead, validatedSettings } from "../settings.ts";
import { addonStatusText, forgetAddonCharacters, inventoryStatusText, questieStatusText, readWowFolder, tsmStatusText } from "../folder-data.ts";
import { applyAddonCharacters } from "../addon.ts";
import { findCharacter, listedCharacters, saveSettings, setStatus, state } from "../state.ts";
import { shortDateTime } from "../dates.ts";
import { WOW_FOLDER } from "../wow-folder.ts";
import { render } from "../gear.ts";

export const SETTINGS_TABS = [
  { key: "characters", label: "Characters" },
  { key: "folder", label: "WoW folder" },
  { key: "backup", label: "Backup" }
];

export const settingsForm = reactive({
  tab: "characters",
  lookahead: ""
});

export const removal = reactive({ slug: "", name: "" });

const STALE_AFTER_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;

function settingsDialog(): HTMLDialogElement {
  return document.getElementById("settings-dialog") as HTMLDialogElement;
}

export function showSettingsTab(tabKey: string): void {
  settingsForm.tab = tabKey;
}

export function openSettings(): void {
  settingsForm.lookahead = String(state.settings.lookaheadLevels);
  showSettingsTab("characters");
  settingsDialog().showModal();
}

export function closeSettings(): void {
  state.settings.lookaheadLevels = clampedLookahead(settingsForm.lookahead);
  saveSettings();
  render();
}

export interface CharacterRow {
  slug: string;
  name: string;
  nameClass: string;
  summary: string;
  saved: string;
  isStale: boolean;
}

function savedAtOf(slug: string): number {
  for (const character of state.addonCharacters || []) {
    if (character.slug === slug) {
      return character.savedAt;
    }
  }
  return 0;
}

export function characterRows(): CharacterRow[] {
  const now = Date.now();
  return listedCharacters().map(function rowOf(character) {
    const snapshot = state.snapshots[character.slug];
    const specNames = characterSpecs(character, snapshot).map(specLabel);
    const savedAt = savedAtOf(character.slug);
    return {
      slug: character.slug,
      name: character.displayName,
      nameClass: "class-name-" + String(snapshot.className).toLowerCase(),
      summary: "Level " + snapshot.level + " " + snapshot.className + " · " + specNames.join(" / "),
      saved: "saved " + shortDateTime(savedAt),
      isStale: now - savedAt > STALE_AFTER_MILLISECONDS
    };
  });
}

function showCharacterChange(): void {
  saveSettings();
  applyAddonCharacters();
  render();
}

export function removeCharacter(slug: string): void {
  const character = findCharacter(slug);
  if (character === null) {
    return;
  }
  if (!state.settings.removedCharacters) {
    state.settings.removedCharacters = {};
  }
  state.settings.removedCharacters[slug] = Date.now();
  removal.slug = slug;
  removal.name = character.displayName;
  showCharacterChange();
}

export function undoRemoval(): void {
  if (removal.slug === "" || !state.settings.removedCharacters) {
    return;
  }
  delete state.settings.removedCharacters[removal.slug];
  removal.slug = "";
  removal.name = "";
  showCharacterChange();
}

export function folderStatusText(): string {
  if (state.wowFolderConnected) {
    return "Connected.";
  }
  if (state.tsm !== null) {
    return "Not connected. TSM prices still come from the AppData.lua file you picked earlier.";
  }
  return "Not connected.";
}

export interface SourceStatus {
  key: string;
  text: string;
  found: boolean;
}

export function sourceStatuses(): SourceStatus[] {
  return [
    { key: "addon-status", text: addonStatusText(), found: state.addonCharacters !== null },
    { key: "questie-status", text: questieStatusText(), found: state.questie !== null },
    { key: "tsm-status", text: tsmStatusText(), found: state.tsm !== null && state.tsm.scope !== null },
    { key: "inventory-status", text: inventoryStatusText(), found: state.inventory !== null }
  ];
}

export async function connectWowFolder(): Promise<void> {
  if (!window.showDirectoryPicker) {
    setStatus("This browser can't read local folders. Use Chrome.", "error");
    return;
  }
  try {
    const folder = await window.showDirectoryPicker({ id: "wow-folder", mode: "read" });
    if ((await WOW_FOLDER.addonsDirectory(folder)) === null) {
      setStatus("That folder has no Interface/AddOns inside. Pick your World of Warcraft or _forever_ folder.", "error");
      return;
    }
    await WOW_FOLDER.storeHandle(WOW_FOLDER.folderKey, folder);
    setStatus("Reading your WoW folder…", "info");
    await readWowFolder(true);
    setStatus("WoW folder connected.", "success");
    render();
  } catch (error) {
    if ((error as Error).name !== "AbortError") {
      setStatus((error as Error).message, "error");
    }
  }
}

export async function disconnectWowFolder(): Promise<void> {
  await WOW_FOLDER.forgetHandle(WOW_FOLDER.folderKey);
  state.tsm = null;
  state.questie = null;
  state.inventory = null;
  state.wowFolderConnected = false;
  forgetAddonCharacters();
  setStatus("WoW folder disconnected.", "info");
  render();
}

export function exportSettings(): void {
  const blob = new Blob([JSON.stringify(state.settings, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "forever-planner-settings.json";
  link.click();
  URL.revokeObjectURL(link.href);
}

function applyImportedText(text: string): void {
  try {
    const imported = validatedSettings(JSON.parse(text));
    if (imported === null) {
      setStatus("That file is not a valid settings file. Nothing was changed.", "error");
      return;
    }
    state.settings = imported;
    saveSettings();
    applyAddonCharacters();
    render();
    setStatus("Settings loaded.", "success");
  } catch {
    setStatus("That file is not a valid settings file.", "error");
  }
}

export async function importSettings(file: File): Promise<void> {
  applyImportedText(await file.text());
}
