import { expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import ProfessionPlanTabs from "../../web/src/components/ProfessionPlanTabs.vue";
import type { PlanPath } from "../../web/src/types.ts";
import type { PlanTab } from "../../web/src/ui/profession-stage-rows.ts";

function tab(path: PlanPath, title: string, open: boolean, extra?: Partial<PlanTab>): PlanTab {
  return Object.assign({ path: path, title: title, open: open, hasPlan: true, busy: false, total: 269300, moneyBack: 29100, net: 240200, salesBack: 0, showsRisk: false }, extra);
}

function tabs(list: PlanTab[]) {
  return mount(ProfessionPlanTabs, { props: { tabs: list }, global: { stubs: { MoneyAmount: true } } });
}

test("both plans sit side by side with the net first, then what each spends and gets back, and the open one is marked", async function tabsSideBySide() {
  const view = tabs([tab("easy", "Easy leveling", true), tab("profit", "Profit: sell what you make", false, { total: 514000, moneyBack: 450800, net: 63200, salesBack: 391200, showsRisk: true })]);
  const buttons = view.findAll("button[role=tab]");
  expect(buttons.map(function titleOf(button) { return button.find(".guide-tab-title").text(); })).toEqual(["Easy leveling", "Profit: sell what you make"]);
  expect(buttons[0].attributes("aria-selected")).toBe("true");
  expect(buttons[0].classes()).toContain("guide-tab-open");
  expect(buttons[1].attributes("aria-selected")).toBe("false");
  expect(buttons[0].find(".guide-tab-net money-amount-stub").attributes("copper")).toBe("240200");
  expect(buttons[0].find(".guide-tab-numbers").text()).toMatch(/^spend\s+· back$/);
  expect(buttons[0].findAll(".guide-tab-numbers money-amount-stub").map(function copperOf(stub) { return stub.attributes("copper"); })).toEqual(["269300", "29100"]);
  expect(buttons[0].find(".guide-tab-risk").exists()).toBe(false);
  expect(buttons[1].find(".guide-tab-risk").text()).toBe("of the money back needs auction house sales");
  expect(buttons[1].find(".guide-tab-risk money-amount-stub").attributes("copper")).toBe("391200");
  await buttons[1].trigger("click");
  expect(view.emitted("choose")).toEqual([["profit"]]);
});

test("a tab without a plan says so, and one being made says it's making the plan", function tabsWithoutPlan() {
  const view = tabs([tab("easy", "Easy leveling", true, { hasPlan: false }), tab("profit", "Profit: sell what you make", false, { hasPlan: false, busy: true })]);
  const heads = view.findAll(".guide-tab-head");
  expect(heads[0].text()).toMatch(/^Easy leveling\s*No plan yet$/);
  expect(heads[1].text()).toMatch(/^Profit: sell what you make\s*Making the plan…$/);
  expect(view.findAll(".guide-tab-numbers")).toHaveLength(0);
});
