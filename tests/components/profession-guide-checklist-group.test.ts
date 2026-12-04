import { expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";
import type { ChecklistGroup, ChecklistLine } from "../../web/src/ui/profession-checklist.ts";

vi.mock("../../web/src/ui/profession-checklist.ts", async function checklistMock(importOriginal) {
  const actual = await importOriginal<typeof import("../../web/src/ui/profession-checklist.ts")>();
  return Object.assign({}, actual, {
    groupSummary: function summaryOf(group: ChecklistGroup) {
      const done = group.lines.filter(function isDone(line: ChecklistLine) { return line.done; }).length;
      return { progress: done + " of " + group.lines.length + " done", cost: 0, done: group.lines.length > 0 && done === group.lines.length };
    }
  });
});

const ProfessionGuideChecklistGroup = (await import("../../web/src/components/ProfessionGuideChecklistGroup.vue")).default;

function line(key: string, done: boolean): ChecklistLine {
  return { key: key, tick: "bought", done: done, label: "Buy", labelStart: "Buy", person: "", personClass: "", labelEnd: "", note: "", items: [], hasCost: true, hasPrice: true, cost: 100, postage: 0, pattern: null };
}

function group(key: string, folds: boolean, lines: ChecklistLine[]): ChecklistGroup {
  return { key: key, number: 2, look: { icon: "", nameClass: "" }, name: "Test Hero", place: "· auction house and vendor", title: "", subtitle: "", lines: lines, bags: [], isShop: key === "shop", folds: folds };
}

function mounted(entry: ChecklistGroup) {
  return mount(ProfessionGuideChecklistGroup, {
    props: { group: entry, tickAllLabel: "Tick all", hasMaterials: true, exportName: "Tailoring", toBuy: [], hasToBuy: false },
    global: { stubs: { ClassIcon: true, CraftingItemLabel: true, MoneyAmount: true, ProfessionGuideChecklistLine: true, ShoppingCopyButtons: true } }
  });
}

test("the auction house group stays open with a chevron until everything in it is ticked, then folds", function shopGroupFolds() {
  const open = mounted(group("shop", true, [line("a", true), line("b", false)]));
  expect(open.find("details").attributes("open")).toBeDefined();
  expect(open.find("summary .guide-group-chevron").exists()).toBe(true);
  const folded = mounted(group("shop", true, [line("a", true), line("b", true)]));
  expect(folded.find("details").attributes("open")).toBeUndefined();
  expect(folded.find("summary .guide-group-chevron").exists()).toBe(true);
});

test("the bank and mailbox group is always open and has no chevron", function bankGroupOpen() {
  const bank = mounted(group("bank", false, [line("a", true)]));
  expect(bank.find("details").exists()).toBe(false);
  expect(bank.find("section .guide-group-head").exists()).toBe(true);
  expect(bank.find(".guide-group-chevron").exists()).toBe(false);
});
