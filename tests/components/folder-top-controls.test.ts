import { expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";

const shown = { options: [], selected: "", hasOneScope: true, isConnected: true };
const clicks: string[] = [];

vi.mock("../../web/src/ui/folder-controls.ts", async function folderControlsMock() {
  const { ref } = await import("vue");
  return {
    folderTopControlsView: function view() {
      return shown;
    },
    isReading: ref(false),
    chooseScope: function choose() {
      clicks.push("scope");
    },
    connectFolder: function connect() {
      clicks.push("connect");
    },
    refreshFolderData: function refresh() {
      clicks.push("refresh");
    }
  };
});

vi.mock("../../web/src/ui/settings.ts", function settingsMock() {
  return {
    openSettings: function open() {
      clicks.push("settings");
    }
  };
});

const FolderTopControls = (await import("../../web/src/components/FolderTopControls.vue")).default;

test("the tool pages' top bar opens the same Settings as the gear page, connected or not", async function settingsButton() {
  shown.isConnected = true;
  let wrapper = mount(FolderTopControls);
  clicks.length = 0;
  await wrapper.find("#settings-button").trigger("click");
  expect(clicks).toEqual(["settings"]);
  shown.isConnected = false;
  wrapper = mount(FolderTopControls);
  expect(wrapper.find("#crafting-connect-button").exists()).toBe(true);
  expect(wrapper.find("#settings-button").text()).toBe("Settings");
});
