import { beforeEach, expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";

const plan = vi.hoisted(function sharedPlan() {
  return { picks: [] };
});

vi.mock("../../web/src/ui/gear-plan.ts", function gearPlanMock() {
  return {
    characterPlan: function planOf() { return {}; },
    slotPicks: function picksOf() { return plan.picks; },
    pickedItem: function itemOf(pick) { return pick.item; }
  };
});
vi.mock("../../web/src/ui/upgrade-card.ts", function upgradeCardMock() {
  return {
    comparisonTooltip: function comparison(slot, snapshot, character, candidate) { return { title: candidate.item.name, titleClass: "", subtitle: "", lines: [] }; },
    itemTooltip: function equipped(item) { return { title: item.name, titleClass: "", subtitle: "", lines: [] }; },
    slotGainBadge: function badge() { return "+10%"; }
  };
});
vi.mock("../../web/src/scoring.ts", function scoringMock() {
  return { mainHandSwing: function swing() { return null; } };
});

const PaperDollSlot = (await import("../../web/src/components/PaperDollSlot.vue")).default;

beforeEach(function resetPlan() {
  plan.picks = [];
});

const MACE = { id: 1, name: "Bigger Rock on Bigger Stick", quality: "RARE" };
const UPGRADE = { id: 2, name: "Taran Icebreaker", quality: "EPIC" };

function slot(equipment, options) {
  return mount(PaperDollSlot, {
    props: {
      slotDefinition: { key: "MAIN_HAND", label: "Main hand", column: "bottom" },
      snapshot: { equipment: equipment },
      character: { slug: "test" },
      options: options
    },
    global: { stubs: { ItemIcon: true } }
  });
}

function tooltipLabels(view) {
  return view.findAll(".tooltip-label").map(function textOf(label) { return label.text(); });
}

test("a slot with an upgrade shows its gain and jumps to its upgrades, comparing what you wear with the best one", function upgradeSlot() {
  const view = slot({ MAIN_HAND: MACE }, { best: { item: UPGRADE, gain: 92 } });
  expect(view.find(".slot-badge-gain").text()).toBe("+10%");
  expect(view.find(".slot-badge-picked").exists()).toBe(false);
  expect(view.find("a").attributes("href")).toBe("#upgrade-MAIN_HAND");
  expect(tooltipLabels(view)).toEqual(["Equipped", "Best upgrade"]);
  expect(view.findAll(".tooltip-title").map(function titleOf(title) { return title.text(); })).toEqual(["Bigger Rock on Bigger Stick", "Taran Icebreaker"]);
  expect(view.find("a").attributes("aria-label")).toBe("Main hand: Bigger Rock on Bigger Stick. Best upgrade +10%");
});

test("a slot with a pick shows the tick and compares with the pick", function pickedSlot() {
  plan.picks = [{ item: UPGRADE }];
  const view = slot({ MAIN_HAND: MACE }, { best: { item: UPGRADE, gain: 92 } });
  expect(view.find(".slot-badge-picked").text()).toBe("✓");
  expect(view.find(".slot-badge-gain").exists()).toBe(false);
  expect(tooltipLabels(view)).toEqual(["Equipped", "In your plan"]);
  expect(view.find("a").attributes("aria-label")).toContain("In your plan: Taran Icebreaker");
});

test("an empty slot shows its pick, or else its best upgrade, faded in the slot", function ghostSlot() {
  const upgradeOnly = slot({}, { best: { item: UPGRADE, gain: 92 } });
  expect(upgradeOnly.find(".slot-ghost item-icon-stub").exists()).toBe(true);
  expect(upgradeOnly.find(".icon-empty").exists()).toBe(false);
  plan.picks = [{ item: MACE }];
  const picked = slot({}, { best: { item: UPGRADE, gain: 92 } });
  expect(picked.find(".slot-ghost item-icon-stub").exists()).toBe(true);
  expect(picked.find(".slot-badge-picked").exists()).toBe(true);
});

test("an empty slot without upgrades says it's empty and goes nowhere", function emptySlot() {
  const view = slot({}, null);
  expect(view.find(".icon-empty").exists()).toBe(true);
  expect(view.find("a").attributes("href")).toBeUndefined();
  expect(tooltipLabels(view)).toEqual(["Equipped"]);
  expect(view.find(".tooltip-subtitle").text()).toBe("Empty");
});
