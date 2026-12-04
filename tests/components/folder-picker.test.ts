import { expect, test } from "vitest";
import "../../web/src/legacy.ts";
import { canReadFolders, pickWowFolder } from "../../web/src/ui/folder-picker.ts";
import { state } from "../../web/src/state.ts";

function statusLine(): HTMLElement {
  document.body.innerHTML = "<p id=\"status-line\"></p>";
  return document.getElementById("status-line") as HTMLElement;
}

function folderWithout(name: string): FileSystemDirectoryHandle {
  return {
    name: name,
    getDirectoryHandle: function missing(): Promise<FileSystemDirectoryHandle> {
      return Promise.reject(new DOMException("not found", "NotFoundError"));
    }
  } as unknown as FileSystemDirectoryHandle;
}

test("a browser that can't read folders is told to use Chrome or Edge", async function noFolderAccess() {
  const line = statusLine();
  window.showDirectoryPicker = undefined;
  expect(await pickWowFolder()).toBe(false);
  expect(line.textContent).toBe("This browser can't read local folders. Use Chrome or Edge.");
  expect(line.dataset.kind).toBe("error");
});

test("a folder that isn't the game's asks for the WoW folder and is remembered as wrong", async function notTheWowFolder() {
  const line = statusLine();
  window.showDirectoryPicker = function pick(): Promise<FileSystemDirectoryHandle> {
    return Promise.resolve(folderWithout("Downloads"));
  };
  expect(await pickWowFolder()).toBe(false);
  expect(line.textContent).toBe("That isn't the World of Warcraft folder. Pick the one that holds _forever_.");
  expect(state.folderCheck).toEqual({ isGameFolder: false, addons: [] });
  window.showDirectoryPicker = undefined;
});

test("only a browser with a folder picker can read the WoW folder", function readsFolders() {
  window.showDirectoryPicker = undefined;
  expect(canReadFolders()).toBe(false);
  window.showDirectoryPicker = function pick(): Promise<FileSystemDirectoryHandle> {
    return Promise.resolve(folderWithout("Downloads"));
  };
  expect(canReadFolders()).toBe(true);
  window.showDirectoryPicker = undefined;
});
