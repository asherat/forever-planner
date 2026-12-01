import { expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import ProfessionGuideSidebar from "../../web/src/components/ProfessionGuideSidebar.vue";

function takingRow(itemId, quantity) {
  return { key: "row-" + itemId, itemId: itemId, character: "Gominolo", recipient: "", count: 1, placeCounts: {}, quantity: quantity, places: "bank", note: "" };
}

function otherCharacter(name, included, rows) {
  return { key: name, character: name, look: { icon: "", nameClass: "" }, rows: rows, included: included };
}

function sidebar(otherCharacters) {
  return mount(ProfessionGuideSidebar, {
    props: { title: "First Aid", total: 0, stillToBuy: 0, shopping: [], bank: [], otherCharacters: otherCharacters },
    global: { stubs: { CraftingItemLabel: true, MoneyAmount: true, ClassIcon: true } }
  });
}

test("each other character has a tick box that reports its name", async () => {
  const view = sidebar([otherCharacter("Gominolo", true, [takingRow(2589, "20×")]), otherCharacter("Salmonbane", true, [])]);
  await view.findAll("input[type=checkbox]")[1].trigger("change");
  expect(view.emitted("toggleCharacter")).toEqual([["Salmonbane"]]);
});

test("an unticked character stays listed, greyed and without its materials", () => {
  const view = sidebar([otherCharacter("Gominolo", false, [takingRow(2589, "20×")])]);
  const label = view.find("label");
  expect(label.classes()).toContain("guide-character-ignored");
  expect(label.text()).toContain("ignored for this plan");
  expect(view.find("input[type=checkbox]").element.checked).toBe(false);
  expect(view.findAll(".guide-collect")).toHaveLength(0);
});

test("a ticked character lists what to collect from it", () => {
  const view = sidebar([otherCharacter("Gominolo", true, [takingRow(2589, "20×"), takingRow(2592, "5×")])]);
  expect(view.find("label").classes()).not.toContain("guide-character-ignored");
  expect(view.findAll(".guide-collect")).toHaveLength(2);
});
