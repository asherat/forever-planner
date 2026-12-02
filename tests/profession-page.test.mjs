import test from "node:test";
import assert from "node:assert/strict";
import { resetPlanner } from "./helpers/realm.mjs";
import { chooseProfession, guideForm, refreshGuideForm, startGuidePage } from "../web/src/ui/profession-page.ts";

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
