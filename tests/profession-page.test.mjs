import test from "node:test";
import assert from "node:assert/strict";
import { resetPlanner } from "./helpers/realm.mjs";
import { chooseProfession, guideForm, refreshGuideForm, startGuidePage } from "../web/src/ui/profession-page.ts";
import { checklistGroups } from "../web/src/ui/profession-checklist.ts";

function engineerWithPlan(skill, planTarget) {
  const { character, snapshot } = resetPlanner([]);
  snapshot.professions = [{ name: "Engineering", skillPoints: skill, recipeIds: [] }];
  if (planTarget !== null) {
    character.professionGuides = { Engineering: { createdAt: 1, guide: { profession: "Engineering", from: 1, to: planTarget, steps: [] }, doneSteps: [], boughtMaterials: [] } };
  }
  return snapshot;
}

test("the profession form keeps the saved plan's target skill", () => {
  engineerWithPlan(50, 150);
  chooseProfession("Engineering");
  assert.equal(guideForm.from, 50);
  assert.equal(guideForm.to, 150);
});

test("the profession form is filled in again when the character's professions arrive after the page started", () => {
  const { snapshot } = resetPlanner([]);
  snapshot.professions = [];
  startGuidePage();
  assert.equal(guideForm.from, 1);
  snapshot.professions = [{ name: "Leatherworking", skillPoints: 165, recipeIds: [] }, { name: "Skinning", skillPoints: 271, recipeIds: [] }];
  refreshGuideForm();
  assert.equal(guideForm.profession, "Leatherworking");
  assert.equal(guideForm.from, 165);
});

test("the profession form aims for the end of the next trainer rank without a plan, or once the plan's target is reached", () => {
  engineerWithPlan(50, null);
  chooseProfession("Engineering");
  assert.equal(guideForm.to, 75);
  engineerWithPlan(75, null);
  chooseProfession("Engineering");
  assert.equal(guideForm.to, 150);
  engineerWithPlan(160, 150);
  chooseProfession("Engineering");
  assert.equal(guideForm.to, 225);
});

test("Refresh moves the from skill up to the character's new skill and keeps the target", () => {
  const snapshot = engineerWithPlan(50, 150);
  chooseProfession("Engineering");
  guideForm.to = 200;
  snapshot.professions[0].skillPoints = 80;
  refreshGuideForm();
  assert.equal(guideForm.profession, "Engineering");
  assert.equal(guideForm.from, 80);
  assert.equal(guideForm.to, 200);
});

test("Refresh aims the form at the plan's target or the next rank's end once the new skill reaches the old target", () => {
  const snapshot = engineerWithPlan(50, 150);
  chooseProfession("Engineering");
  guideForm.to = 100;
  snapshot.professions[0].skillPoints = 120;
  refreshGuideForm();
  assert.equal(guideForm.to, 150);
  snapshot.professions[0].skillPoints = 160;
  refreshGuideForm();
  assert.equal(guideForm.to, 225);
});

function patternRow(recipeId, fromVendor) {
  return { key: recipeId, name: "Formula " + recipeId, where: "from skill 290", cost: 90000, hasCost: true, source: { text: "", lines: [] }, skipNote: null, fromVendor: fromVendor };
}

function materialRow(itemId, fromVendor) {
  return { key: "Artisan:" + itemId, itemId: itemId, inputId: "material-" + itemId, count: 10, quantity: "10×", cost: 1000, hasPrice: true, fromVendor: fromVendor, bought: false, buyer: "" };
}

function shopHeading(materials, patterns) {
  const saved = { createdAt: 1, guide: { profession: "Enchanting", from: 225, to: 300, steps: [] }, doneSteps: [], boughtMaterials: [], doneTasks: [] };
  const groups = checklistGroups(saved, { rankName: "Artisan", ownName: "Test Hero", tallies: [], materials: materials, patterns: patterns, knownRecipeIds: [], lookOf: function look() { return { icon: "", nameClass: "" }; }, firstNumber: 1 });
  return groups.find(function isShop(group) { return group.key === "shop"; }).place;
}

test("the crafter's shopping heading names the vendor when a pattern is sold by one, not only by its materials", () => {
  assert.equal(shopHeading([materialRow(11176, false)], [patternRow(51429, true)]), "· auction house and vendor");
  assert.equal(shopHeading([], [patternRow(51429, true)]), "· vendor");
  assert.equal(shopHeading([materialRow(11176, false)], [patternRow(51429, false)]), "· auction house");
  assert.equal(shopHeading([], [patternRow(51429, false)]), "· auction house");
});
