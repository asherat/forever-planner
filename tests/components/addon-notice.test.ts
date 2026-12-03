import { expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { reactive } from "vue";
import type { AddonNoticeView } from "../../web/src/ui/addon-notice.ts";

const shown: { notice: AddonNoticeView | null } = reactive({ notice: null });

vi.mock("../../web/src/ui/addon-notice.ts", function addonNoticeMock() {
  return {
    addonNotice: function notice() {
      return shown.notice;
    }
  };
});

const AddonNotice = (await import("../../web/src/components/AddonNotice.vue")).default;

test("says the addon is out of date, with both versions and where to download it", async function outOfDate() {
  shown.notice = { versions: "(0.4.0; the newest is 0.5.0)", downloadUrl: "https://example.test/addon" };
  const view = mount(AddonNotice);
  const notice = view.find(".addon-notice");
  expect(notice.text()).toContain("Your Upgradinator addon is out of date (0.4.0; the newest is 0.5.0), so some of your characters' data is missing.");
  expect(notice.text()).toContain("then /reload in game and press Refresh.");
  expect(notice.find("a").attributes("href")).toBe("https://example.test/addon");
  shown.notice = null;
  await view.vm.$nextTick();
  expect(view.find(".addon-notice").exists()).toBe(false);
});
