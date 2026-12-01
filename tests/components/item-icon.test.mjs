import { beforeEach, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import ItemIcon from "../../web/src/components/ItemIcon.vue";

const ICONS = "https://render.worldofwarcraft.com/forever-eu/icons/56/";

beforeEach(() => {
  window.GAME_RULES = { unknownIconId: 134400 };
});

function iconOf(item) {
  return mount(ItemIcon, { props: { item: Object.assign({ id: 1, name: "Sample", quality: "RARE" }, item), size: "large" } });
}

test("an item from the simulator gets its icon from Blizzard by name", () => {
  expect(iconOf({ iconName: "inv_axe_02" }).find("img").attributes("src")).toBe(ICONS + "inv_axe_02.jpg");
});

test("a numbered simulator icon is asked for by its number", () => {
  expect(iconOf({ iconName: "unknown_8382581" }).find("img").attributes("src")).toBe(ICONS + "8382581.jpg");
});

test("an icon Blizzard doesn't have turns into the question mark", async () => {
  const icon = iconOf({ iconName: "trade_archaeology_insect-in-amber" });
  await icon.find("img").trigger("error");
  expect(icon.find("img").attributes("src")).toBe(ICONS + "134400.jpg");
});

test("the icon shows the item's quality", () => {
  expect(iconOf({ icon: 135274 }).find("img").classes()).toEqual(["item-icon", "large", "quality-rare"]);
});
