import type { Page } from "playwright-core";
import { CHARACTER_NAME, WOW_FILES } from "./fixtures.ts";

const SAVE_PATH = "WTF/Account/Account1/SavedVariables/Upgradinator.lua";
const GAME = "World of Warcraft/_forever_";
const WAIT_MILLISECONDS = 10000;
const UPGRADINATOR = { "Interface/AddOns/Upgradinator/Upgradinator.toc": "## Title: Upgradinator" };
const BOTH_ADDONS = { "Interface/AddOns/Upgradinator/Upgradinator.toc": "## Title: Upgradinator", "Interface/AddOns/QuestieDB/QuestieDB_Forever.toc": "## Version: 1" };
const NOT_THE_GAME = "now: That isn't the World of Warcraft folder. Pick the one that holds _forever_.";

type Files = Record<string, string>;

interface SetupFlow {
  name: string;
  run(page: Page, origin: string): Promise<void>;
}

export function pickFromPrivateFolder(): void {
  window.showDirectoryPicker = async function pickPrivateFolder(): Promise<FileSystemDirectoryHandle> {
    let directory = await navigator.storage.getDirectory();
    const chosen = (window as unknown as { pickedPath?: string }).pickedPath || "World of Warcraft";
    for (const part of chosen.split("/")) {
      directory = await directory.getDirectoryHandle(part, { create: true });
    }
    return directory;
  };
}

async function writeFiles(page: Page, base: string, files: Files): Promise<void> {
  await page.evaluate(async function writePrivateFiles(input: { base: string; files: Files }) {
    let root = await navigator.storage.getDirectory();
    for (const part of input.base.split("/")) {
      root = await root.getDirectoryHandle(part, { create: true });
    }
    for (const filePath of Object.keys(input.files)) {
      const parts = filePath.split("/");
      let directory = root;
      for (const part of parts.slice(0, -1)) {
        directory = await directory.getDirectoryHandle(part, { create: true });
      }
      const writable = await (await directory.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
      await writable.write(input.files[filePath]);
      await writable.close();
    }
  }, { base: base, files: files });
}

function withSave(files: Files): Files {
  return Object.assign({ [SAVE_PATH]: WOW_FILES[SAVE_PATH] }, files);
}

async function pickNext(page: Page, folderPath: string): Promise<void> {
  await page.evaluate(function choose(chosen: string) {
    (window as unknown as { pickedPath?: string }).pickedPath = chosen;
  }, folderPath);
}

async function connect(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Connect WoW folder" }).first().click();
}

async function shownSteps(page: Page): Promise<string[]> {
  return page.evaluate(function readSteps() {
    return Array.from(document.querySelectorAll("#welcome .setup-step")).map(function stepText(step) {
      const state = step.className.replace("setup-step setup-step-", "");
      const note = step.querySelector(".setup-note");
      if (note === null) {
        return state;
      }
      return state + ": " + (note.textContent || "");
    });
  });
}

async function expectSteps(page: Page, expected: string[]): Promise<void> {
  const until = Date.now() + WAIT_MILLISECONDS;
  let shown = await shownSteps(page);
  while (shown.join(" | ") !== expected.join(" | ") && Date.now() < until) {
    await page.waitForTimeout(200);
    shown = await shownSteps(page);
  }
  if (shown.join(" | ") !== expected.join(" | ")) {
    throw new Error("expected steps [" + expected.join(" | ") + "] but saw [" + shown.join(" | ") + "]");
  }
}

async function expectPlanner(page: Page): Promise<void> {
  await page.locator("#character-name").filter({ hasText: CHARACTER_NAME }).waitFor({ timeout: WAIT_MILLISECONDS });
}

async function comeBackToTab(page: Page): Promise<void> {
  await page.evaluate(function becomeVisible() {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: function visible() { return "visible"; } });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function clickBrowserWindow(page: Page): Promise<void> {
  await page.evaluate(function focusWindow() {
    window.dispatchEvent(new Event("focus"));
  });
}

const FOLDER_SET = "done: Connected";
const ADDONS_SET = "done: Found Upgradinator and QuestieDB";
const WAITING_FOR_SAVE = "now: No save yet. WoW writes it on /reload or log out.";

async function folderThenAddonsThenSave(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, { "Wow.exe": "game" });
  await expectSteps(page, ["now: Pick the World of Warcraft folder.", "later", "later"]);
  await connect(page);
  await expectSteps(page, [FOLDER_SET, "now: Not in your AddOns folder yet.", "later"]);
  await writeFiles(page, GAME, BOTH_ADDONS);
  await comeBackToTab(page);
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
  await writeFiles(page, GAME, withSave({}));
  await comeBackToTab(page);
  await expectPlanner(page);
}

async function addonsThenFolderThenSave(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await connect(page);
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
  await writeFiles(page, GAME, withSave({}));
  await page.getByRole("button", { name: "Check again" }).click();
  await expectPlanner(page);
}

async function playedBefore(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, withSave(BOTH_ADDONS));
  await connect(page);
  await expectPlanner(page);
}

async function questieMissing(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, UPGRADINATOR);
  await connect(page);
  await expectSteps(page, [FOLDER_SET, "now: Found Upgradinator, not QuestieDB yet.", "later"]);
}

async function wrongFolderFirst(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await writeFiles(page, "Documents", { "notes.txt": "notes" });
  await pickNext(page, "Documents");
  await connect(page);
  await expectSteps(page, [NOT_THE_GAME, "later", "later"]);
  await pickNext(page, "World of Warcraft");
  await connect(page);
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
}

async function foreverFolderItself(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await pickNext(page, GAME);
  await connect(page);
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
}

async function retailFolder(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await writeFiles(page, "World of Warcraft/_retail_", { "Interface/AddOns/Details/Details.toc": "## Title: Details", "WTF/Config.wtf": "SET a b" });
  await pickNext(page, "World of Warcraft/_retail_");
  await connect(page);
  await expectSteps(page, [NOT_THE_GAME, "later", "later"]);
}

async function addonsFolderItself(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await pickNext(page, GAME + "/Interface/AddOns");
  await connect(page);
  await expectSteps(page, [NOT_THE_GAME, "later", "later"]);
}

async function gameBesideBrowser(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await connect(page);
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
  await writeFiles(page, GAME, withSave({}));
  await clickBrowserWindow(page);
  await expectPlanner(page);
}

async function reloadMidSetup(page: Page, origin: string): Promise<void> {
  await page.goto(origin + "/index.html");
  await writeFiles(page, GAME, BOTH_ADDONS);
  await connect(page);
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
  await page.reload();
  await expectSteps(page, [FOLDER_SET, ADDONS_SET, WAITING_FOR_SAVE]);
}

export const SETUP_FLOWS: SetupFlow[] = [
  { name: "setup: folder, then addons, then a save, coming back to the tab each time", run: folderThenAddonsThenSave },
  { name: "setup: addons, then folder, then a save and Check again", run: addonsThenFolderThenSave },
  { name: "setup: a player who already has a save goes straight to the planner", run: playedBefore },
  { name: "setup: only Upgradinator installed names QuestieDB as missing", run: questieMissing },
  { name: "setup: a wrong folder first, then the right one", run: wrongFolderFirst },
  { name: "setup: picking the _forever_ folder itself", run: foreverFolderItself },
  { name: "setup: picking the _retail_ folder is refused", run: retailFolder },
  { name: "setup: picking the AddOns folder is refused", run: addonsFolderItself },
  { name: "setup: clicking back into the browser beside the game", run: gameBesideBrowser },
  { name: "setup: reloading the page mid-setup keeps the steps", run: reloadMidSetup }
];
