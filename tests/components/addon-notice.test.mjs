import { expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { reactive } from "vue";

const shown = reactive({ notice: null });

vi.mock("../../web/src/ui/addon-notice.ts", function addonNoticeMock() {
  return {
    addonNotice: function notice() {
      return shown.notice;
    }
  };
});

const AddonNotice = (await import("../../web/src/components/AddonNotice.vue")).default;

test("says the addon is out of date, with both versions and where to download it", async function outOfDate() {
  shown.notice = { versions: "(0.2.0; the newest is 0.3.1)", downloadUrl: "https://example.test/addon" };
  const view = mount(AddonNotice);
  const notice = view.find(".addon-notice");
  expect(notice.text()).toContain("Your Forever Planner addon is out of date (0.2.0; the newest is 0.3.1), so some of your characters' data is missing.");
  expect(notice.text()).toContain("then /reload in game and press Refresh.");
  expect(notice.find("a").attributes("href")).toBe("https://example.test/addon");
  shown.notice = null;
  await view.vm.$nextTick();
  expect(view.find(".addon-notice").exists()).toBe(false);
});
