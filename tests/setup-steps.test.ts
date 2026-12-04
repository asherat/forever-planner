import test from "node:test";
import assert from "node:assert/strict";
import { resetPlanner } from "./helpers/realm.ts";
import { recheckSetupOnReturn, setupStepsView } from "../web/src/ui/setup-steps.ts";
import { WOW_FOLDER } from "../web/src/wow-folder.ts";
import type { AddonCharacter } from "../web/src/addon.ts";

function stepSummary(): string[][] {
  return setupStepsView().steps.map(function summaryOf(step) {
    const buttons: string[] = [];
    if (step.showsConnect) {
      buttons.push("connect");
    }
    if (step.showsCheckAgain) {
      buttons.push("check");
    }
    return [step.classes, String(step.isDone), step.note, buttons.join(",")];
  });
}

function savedCharacter(): AddonCharacter {
  return { slug: "test-hero", displayName: "Test Hero", savedAt: 1, record: {}, perks: null, addonVersion: "0.5.0" };
}

function setUp(): ReturnType<typeof resetPlanner>["state"] {
  const { state } = resetPlanner();
  window.showDirectoryPicker = async function picker() {
    return {} as FileSystemDirectoryHandle;
  };
  state.wowFolderConnected = false;
  state.folderCheck = null;
  state.addonCharacters = null;
  return state;
}

test("before a folder is connected, connecting it is the step to do and the others wait", function beforeConnecting() {
  setUp();
  assert.equal(setupStepsView().readsFolders, true);
  assert.deepEqual(stepSummary(), [
    ["setup-step setup-step-now", "false", "Pick the World of Warcraft folder.", "connect"],
    ["setup-step setup-step-later", "false", "", ""],
    ["setup-step setup-step-later", "false", "", ""]
  ]);
});

test("a folder that isn't the game's says so and stays the step to do", function wrongFolder() {
  const state = setUp();
  state.wowFolderConnected = true;
  state.folderCheck = { isGameFolder: false, addons: [] };
  assert.deepEqual(stepSummary()[0], ["setup-step setup-step-now", "false", "That isn't the World of Warcraft folder. Pick the one that holds _forever_.", "connect"]);
});

test("with the game folder connected, the addon step says what is still missing", function addonStep() {
  const state = setUp();
  state.wowFolderConnected = true;
  state.folderCheck = { isGameFolder: true, addons: [] };
  assert.deepEqual(stepSummary().slice(0, 2), [
    ["setup-step setup-step-done", "true", "Connected", ""],
    ["setup-step setup-step-now", "false", "Not in your AddOns folder yet.", "check"]
  ]);
  state.folderCheck = { isGameFolder: true, addons: ["Upgradinator"] };
  assert.equal(stepSummary()[1][2], "Found Upgradinator, not QuestieDB yet.");
});

test("with both addons installed, the save is the step to do until a character is found", function saveStep() {
  const state = setUp();
  state.wowFolderConnected = true;
  state.folderCheck = { isGameFolder: true, addons: ["Upgradinator", "QuestieDB"] };
  assert.deepEqual(stepSummary().slice(1), [
    ["setup-step setup-step-done", "true", "Found Upgradinator and QuestieDB", ""],
    ["setup-step setup-step-now", "false", "No save yet. WoW writes it on /reload or log out.", "check"]
  ]);
  state.addonCharacters = [savedCharacter()];
  assert.deepEqual(stepSummary()[2], ["setup-step setup-step-done", "true", "Found 1 character", ""]);
});

test("a browser that can't read folders gets no steps to follow", function noFolderPicker() {
  setUp();
  Reflect.deleteProperty(window, "showDirectoryPicker");
  assert.equal(setupStepsView().readsFolders, false);
});

test("coming back to the tab reads the folder again while setup is open, and not otherwise", async function rechecksOnReturn() {
  const state = setUp();
  const listeners: Record<string, () => void> = {};
  const page = { visibilityState: "hidden", addEventListener: function listen(name: string, listener: () => void) { listeners[name] = listener; } };
  globalThis.document = page as unknown as Document;
  let reads = 0;
  WOW_FOLDER.loadHandle = async function countedHandle() {
    reads += 1;
    return null;
  };
  recheckSetupOnReturn();
  state.snapshots = {};
  state.wowFolderConnected = true;
  listeners.visibilitychange();
  page.visibilityState = "visible";
  listeners.visibilitychange();
  await Promise.resolve();
  assert.equal(reads, 1);
  state.wowFolderConnected = false;
  listeners.visibilitychange();
  await Promise.resolve();
  assert.equal(reads, 1);
  Reflect.deleteProperty(globalThis, "document");
});
