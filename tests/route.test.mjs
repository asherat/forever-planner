import test from "node:test";
import assert from "node:assert/strict";
import { planner, resetPlanner, run } from "./helpers/realm.mjs";

function freshRoute() {
  const reset = resetPlanner([]);
  run("routeEditor.pendingGap = null;");
  reset.snapshot.level = 42;
  return { context: planner, character: { slug: "route-test", displayName: "Route Test" }, snapshot: reset.snapshot };
}

function zoneNames(zones) {
  const names = [];
  for (const zone of zones) {
    names.push(zone.name);
  }
  return names;
}

test("suggests zones for the level and faction, best tier first", () => {
  const { context } = freshRoute();
  const suggestions = context.nextZoneSuggestions(42, "HORDE", null);
  const ready = zoneNames(suggestions.ready);
  assert.ok(ready.includes("Riverglades"));
  assert.ok(ready.includes("Tanaris"));
  assert.ok(!ready.includes("Duskwood"), "Alliance-only zones are left out for Horde");
  assert.equal(suggestions.ready[0].tier, "S");
  assert.ok(zoneNames(suggestions.later).includes("Searing Gorge"));
});

test("three zone suggestions show at first, ready zones before later ones, the rest behind Show all", () => {
  const { context } = freshRoute();
  const zones = ["A", "B", "C", "D", "E"].map(function zoneNamed(name) { return { name: name }; });
  const fewReady = context.shownZoneSuggestions({ ready: zones.slice(0, 2), later: zones.slice(2) }, false);
  assert.deepEqual(zoneNames(fewReady.ready), ["A", "B"]);
  assert.deepEqual(zoneNames(fewReady.later), ["C"]);
  assert.equal(fewReady.hiddenCount, 2);
  const manyReady = context.shownZoneSuggestions({ ready: zones.slice(0, 4), later: zones.slice(4) }, false);
  assert.deepEqual(zoneNames(manyReady.ready), ["A", "B", "C"]);
  assert.deepEqual(manyReady.later, []);
  assert.equal(manyReady.hiddenCount, 2);
  const all = context.shownZoneSuggestions({ ready: zones.slice(0, 2), later: zones.slice(2) }, true);
  assert.deepEqual(zoneNames(all.later), ["C", "D", "E"]);
  assert.equal(all.hiddenCount, 0);
});

test("a chosen zone runs from the current level to the end of its range", () => {
  const { context, character, snapshot } = freshRoute();
  context.chooseZone(character, snapshot, "Riverglades");
  const legs = context.routeLegs(character, snapshot);
  assert.equal(legs.length, 1);
  assert.equal(legs[0].fromLevel, 42);
  assert.equal(legs[0].toLevel, 45);
});

test("a zone that starts too late asks how to close the gap", () => {
  const { context, character, snapshot } = freshRoute();
  context.chooseZone(character, snapshot, "Riverglades");
  context.chooseZone(character, snapshot, "Burning Steppes");
  const gap = planner.routeEditor.pendingGap;
  assert.equal(gap.zone, "Burning Steppes");
  assert.equal(gap.fromLevel, 45);
  assert.equal(gap.startLevel, 50);
});

test("closing a gap by staying longer extends the previous zone", () => {
  const { context, character, snapshot } = freshRoute();
  context.chooseZone(character, snapshot, "Riverglades");
  context.chooseZone(character, snapshot, "Burning Steppes");
  context.resolveGap(character, snapshot, "stay", null);
  const legs = context.routeLegs(character, snapshot);
  assert.equal(legs[0].toLevel, 50);
  assert.equal(legs[1].zone, "Burning Steppes");
  assert.equal(legs[1].fromLevel, 50);
});

test("closing a gap with a filler zone inserts it before the chosen zone", () => {
  const { context, character, snapshot } = freshRoute();
  context.chooseZone(character, snapshot, "Riverglades");
  context.chooseZone(character, snapshot, "Burning Steppes");
  context.resolveGap(character, snapshot, "fill", "Tanaris");
  const legs = context.routeLegs(character, snapshot);
  assert.deepEqual([legs[0].zone, legs[1].zone, legs[2].zone], ["Riverglades", "Tanaris", "Burning Steppes"]);
  assert.equal(legs[1].toLevel, 50);
});

test("a dungeon on or off the path counts from its game level", () => {
  const { context, character, snapshot } = freshRoute();
  context.chooseZone(character, snapshot, "Riverglades");
  assert.equal(context.legForSource(character, snapshot, { type: "drop", zone: "Zul'Farrak" }).fromLevel, 42);
  assert.equal(context.legForSource(character, snapshot, { type: "quest", zone: "Zul'Farrak" }).fromLevel, 42);
  assert.equal(context.legForSource(character, snapshot, { type: "drop", zone: "Feralas" }), null);
});

function fullPath(context, character, snapshot) {
  context.chooseZone(character, snapshot, "Riverglades");
  context.chooseZone(character, snapshot, "Tanaris");
  context.chooseZone(character, snapshot, "Un'Goro Crater");
  context.chooseZone(character, snapshot, "Mount Hyjal");
}

test("removing a zone in the middle leaves its levels empty", () => {
  const { context, character, snapshot } = freshRoute();
  fullPath(context, character, snapshot);
  context.removeLeg(character, 0);
  const legs = context.routeLegs(character, snapshot);
  assert.equal(legs[0].zone, null);
  assert.equal(legs[0].fromLevel, 42);
  assert.equal(legs[0].toLevel, 45);
  assert.deepEqual(Array.from(legs[0].removedZones), ["Riverglades"]);
  assert.equal(legs[1].zone, "Tanaris");
  assert.equal(legs[1].fromLevel, 45);
});

test("two removed zones each keep their own empty levels", () => {
  const { context, character, snapshot } = freshRoute();
  fullPath(context, character, snapshot);
  context.removeLeg(character, 0);
  context.removeLeg(character, 2);
  const legs = context.routeLegs(character, snapshot);
  assert.deepEqual(Array.from(legs, function zoneOf(leg) { return leg.zone; }), [null, "Tanaris", null, "Mount Hyjal"]);
  assert.equal(legs[2].fromLevel, 50);
  assert.equal(legs[2].toLevel, 55);
});

test("removing zones next to each other merges their empty levels", () => {
  const { context, character, snapshot } = freshRoute();
  fullPath(context, character, snapshot);
  context.removeLeg(character, 0);
  context.removeLeg(character, 1);
  const legs = context.routeLegs(character, snapshot);
  assert.equal(legs[0].zone, null);
  assert.equal(legs[0].toLevel, 50);
  assert.deepEqual(Array.from(legs[0].removedZones), ["Riverglades", "Tanaris"]);
  assert.equal(legs[1].zone, "Un'Goro Crater");
});

test("filling empty levels puts the new zone in their place", () => {
  const { context, character, snapshot } = freshRoute();
  fullPath(context, character, snapshot);
  context.removeLeg(character, 0);
  context.fillEmptyLevels(character, 0, "The Hinterlands");
  const legs = context.routeLegs(character, snapshot);
  assert.deepEqual([legs[0].zone, legs[0].toLevel, legs[1].zone, legs[1].fromLevel], ["The Hinterlands", 45, "Tanaris", 45]);
});

test("starting the next zone earlier closes the empty levels", () => {
  const { context, character, snapshot } = freshRoute();
  fullPath(context, character, snapshot);
  context.removeLeg(character, 0);
  context.startNextZoneEarlier(character, 0);
  const legs = context.routeLegs(character, snapshot);
  assert.equal(legs[0].zone, "Tanaris");
  assert.equal(legs[0].fromLevel, 42);
});

test("removing the last zone leaves no empty levels behind", () => {
  const { context, character, snapshot } = freshRoute();
  fullPath(context, character, snapshot);
  context.removeLeg(character, 2);
  context.removeLeg(character, 3);
  const legs = context.routeLegs(character, snapshot);
  assert.deepEqual(Array.from(legs, function zoneOf(leg) { return leg.zone; }), ["Riverglades", "Tanaris"]);
});


test("zones you've finished drop off the path, which then starts where the last one ended", () => {
  const { context, character, snapshot } = freshRoute();
  character.route = { startLevel: 42, legs: [{ zone: null, toLevel: 44, removedZones: ["Riverglades"] }, { zone: "Stranglethorn Vale", toLevel: 45 }, { zone: "Tanaris", toLevel: 48 }, { zone: "Un'Goro Crater", toLevel: 53 }] };
  assert.deepEqual(context.dropFinishedZones(character, snapshot), []);
  snapshot.level = 45;
  assert.deepEqual(context.dropFinishedZones(character, snapshot), ["Stranglethorn Vale"]);
  assert.deepEqual(context.routeLegs(character, snapshot).map(function rangeOf(leg) { return [leg.zone, leg.fromLevel, leg.toLevel]; }), [["Tanaris", 45, 48], ["Un'Goro Crater", 48, 53]]);
  snapshot.level = 47;
  assert.deepEqual(context.dropFinishedZones(character, snapshot), []);
  snapshot.level = 60;
  assert.deepEqual(context.dropFinishedZones(character, snapshot), ["Tanaris", "Un'Goro Crater"]);
  assert.equal(context.isRouteActive(character), false);
  assert.equal(character.route.startLevel, null);
});
