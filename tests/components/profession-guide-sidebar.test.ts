import { expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import ProfessionGuideSidebar from "../../web/src/components/ProfessionGuideSidebar.vue";
import type { CharacterTaking, TakingRow } from "../../web/src/ui/profession-stage-rows.ts";

function takingRow(itemId: number, quantity: string): TakingRow {
  return { key: "row-" + itemId, itemId: itemId, character: "Pell", recipient: "", count: 1, placeCounts: {}, quantity: quantity, places: "bank", note: "" };
}

function otherCharacter(name: string, included: boolean, rows: TakingRow[]): CharacterTaking {
  return { key: name, character: name, look: { icon: "", nameClass: "" }, rows: rows, included: included };
}

function sidebar(otherCharacters: CharacterTaking[], moneyBack?: number) {
  return mount(ProfessionGuideSidebar, {
    props: { title: "First Aid", total: 5000, moneyBack: moneyBack || 0, stillToBuy: 0, shopping: [], bank: [], otherCharacters: otherCharacters },
    global: { stubs: { CraftingItemLabel: true, MoneyAmount: true, ClassIcon: true } }
  });
}

test("each other character has a tick box that reports its name", async function tickReportsName() {
  const view = sidebar([otherCharacter("Pell", true, [takingRow(2589, "20×")]), otherCharacter("Wren", true, [])]);
  await view.findAll("input[type=checkbox]")[1].trigger("change");
  expect(view.emitted("toggleCharacter")).toEqual([["Wren"]]);
});

test("an unticked character stays listed, greyed and without its materials", function unticked() {
  const view = sidebar([otherCharacter("Pell", false, [takingRow(2589, "20×")])]);
  const label = view.find("label");
  expect(label.classes()).toContain("guide-character-ignored");
  expect(label.text()).toContain("ignored for this plan");
  expect(view.find<HTMLInputElement>("input[type=checkbox]").element.checked).toBe(false);
  expect(view.findAll(".guide-collect")).toHaveLength(0);
});

test("a ticked character lists what to collect from it", function ticked() {
  const view = sidebar([otherCharacter("Pell", true, [takingRow(2589, "20×"), takingRow(2592, "5×")])]);
  expect(view.find("label").classes()).not.toContain("guide-character-ignored");
  expect(view.findAll(".guide-collect")).toHaveLength(2);
});

test("puts what's still to buy first and big, then the net for the whole plan", function stillToBuyFirst() {
  function amounts(view: ReturnType<typeof sidebar>): (string | undefined)[] {
    return view.findAll("money-amount-stub").map(function copperOf(stub) { return stub.attributes("copper"); });
  }
  const view = sidebar([], 2000);
  expect(view.find(".summary-label").text()).toBe("Still to buy");
  expect(view.find(".summary-big money-amount-stub").attributes("copper")).toBe("0");
  expect(view.text()).toContain("net for the plan");
  expect(view.text()).not.toContain("Whole plan");
  expect(amounts(view)).toEqual(["0", "3000"]);
  expect(amounts(sidebar([]))).toEqual(["0", "5000"]);
});
