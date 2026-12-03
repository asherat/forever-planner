import test from "node:test";
import assert from "node:assert/strict";
import { MAKING_PLAN_LABEL, planning, planningLabel, whilePlanning } from "../web/src/ui/planning.ts";

if (globalThis.requestAnimationFrame === undefined) {
  globalThis.requestAnimationFrame = function nextFrame(callback: FrameRequestCallback): number {
    return Number(setTimeout(callback, 0));
  };
}

test("while a plan is made, its button says so and every plan button waits, then it's back to normal", async function labelsWhilePlanning() {
  const seen: [boolean, string, string][] = [];
  await whilePlanning("form", function makePlan() {
    seen.push([planning.busy, planningLabel("form", "Make a plan"), planningLabel("hint", "Make a new plan")]);
  });
  assert.deepEqual(seen, [[true, MAKING_PLAN_LABEL, "Make a new plan"]]);
  assert.equal(planning.busy, false);
  assert.equal(planningLabel("form", "Make a plan"), "Make a plan");
});

test("a second click while a plan is being made does nothing", async function ignoresSecondClick() {
  const made: string[] = [];
  const first = whilePlanning("form", function makeFirst() {
    made.push("first");
  });
  await whilePlanning("skip:7", function makeSecond() {
    made.push("second");
  });
  await first;
  assert.deepEqual(made, ["first"]);
});

test("a plan that fails still frees the buttons", async function freesButtonsOnFailure() {
  await assert.rejects(whilePlanning("form", function failToPlan() {
    throw new Error("no prices");
  }));
  assert.equal(planning.busy, false);
  assert.equal(planning.key, "");
});
