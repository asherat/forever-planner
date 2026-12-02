import { beforeEach, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import ProfessionGuideStep from "../../web/src/components/ProfessionGuideStep.vue";
import MoneyAmount from "../../web/src/components/MoneyAmount.vue";

beforeEach(() => {
  window.FOREVER_CRAFTING_ITEMS = {};
  window.FOREVER_RECIPE_NAMES = { 1: "Green Silk Pack" };
});

function step(moneyBack) {
  return mount(ProfessionGuideStep, {
    props: {
      step: { recipeId: 1, itemId: 100, from: 170, to: 180, crafts: 17, unitCost: 0, cost: 91375, color: "yellow", reagents: [] },
      from: 170, craftsText: "about 17×", craftsHint: "", bar: {}, done: false, keep: "", uses: "", moneyBack: moneyBack, cooldown: "", recipe: { lines: [] }, materialTree: []
    },
    global: { stubs: { ProfessionGuideSkillBar: true, CraftingItemLabel: true, ComparisonTooltip: true, ProfessionGuideMaterialTree: true, MoneyAmount: true } }
  });
}

test("a step with money back shows cost, money back and net on the right, with the details on hover", () => {
  const view = step({ total: 89516, label: "Money back (auction house)", net: 1859, detail: "17 × about 52s 66c: auction house 56s 1c after the cut, sells 87%, vendor 30s" });
  const money = view.find("dl.guide-step-money");
  expect(money.findAll("dt").map(function textOf(term) { return term.text(); })).toEqual(["Cost", "Money back (auction house)", "Net"]);
  expect(money.findAll("money-amount-stub").map(function copperOf(stub) { return stub.attributes("copper"); })).toEqual(["91375", "89516", "1859"]);
  expect(money.attributes("title")).toContain("sells 87%");
  expect(view.find(".guide-step-cost").exists()).toBe(false);
});

test("a step that earns money shows its net in green", () => {
  const earning = step({ total: 112000, label: "Money back (vendor)", net: -21306, detail: "" });
  expect(earning.find("dd.guide-step-money-net").classes()).toContain("gain-positive");
  const costing = step({ total: 89516, label: "Money back (vendor)", net: 1859, detail: "" });
  expect(costing.find("dd.guide-step-money-net").classes()).not.toContain("gain-positive");
});

test("a step without money back shows only its cost", () => {
  const view = step(null);
  expect(view.find("dl.guide-step-money").exists()).toBe(false);
  expect(view.find(".guide-step-cost money-amount-stub").attributes("copper")).toBe("91375");
});

test("an amount below zero gets one minus sign", () => {
  const view = mount(MoneyAmount, { props: { copper: -1635839 } });
  expect(view.findAll(".money-sign")).toHaveLength(1);
  expect(view.text()).toContain("minus 163g 58s 39c");
  expect(view.text()).not.toContain("-");
});
