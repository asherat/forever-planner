import test from "node:test";
import assert from "node:assert/strict";
import "./helpers/realm.ts";
import { bundleAt, startProgress, useBundle } from "../web/src/profession-bundles.ts";
import type { HeldStock } from "../web/src/profession-bundles.ts";
import type { Candidate, CandidateInput } from "../web/src/profession-candidates.ts";
import type { MoneyBack } from "../web/src/money-back.ts";

const LINEN = 2589;
const BOLT = 2996;
const SHIRT = 2568;
const SURE_UNTIL_20: [number, number, number, number] = [1, 20, 30, 40];

function input(itemId: number, unitCost: number): CandidateInput {
  return { itemId: itemId, quantity: 1, unitCost: unitCost, parts: [], ownCraft: null };
}

function candidate(recipeId: number, itemId: number, inputs: CandidateInput[]): Candidate {
  return {
    info: { recipe: { id: recipeId, profession: "Tailoring", itemId: itemId, quantity: 1, reagents: [] }, levels: SURE_UNTIL_20, learnCost: 0, isKnown: true, chanceBonus: 0 },
    inputs: inputs,
    moneyBack: { each: 0, fallback: 0, sellable: 0, auction: null, saleRate: 0, disenchant: null, vendor: 0 }
  };
}

function sells(each: number, fallback: number, sellable: number): MoneyBack {
  return { each: each, fallback: fallback, sellable: sellable, auction: null, saleRate: 0, disenchant: null, vendor: 0 };
}

function heldStock(entries: [number, number, MoneyBack][]): HeldStock {
  const held: HeldStock = { counts: new Map(), values: new Map() };
  for (const entry of entries) {
    held.counts.set(entry[0], entry[1]);
    held.values.set(entry[0], entry[2]);
  }
  return held;
}

function inputIdOf(entry: CandidateInput): number {
  return entry.itemId;
}

test("a recipe priced before its part was made takes the part from stock once it is made", function followsMadeStock() {
  const bolts = candidate(1, BOLT, [input(LINEN, 10)]);
  const shirts = candidate(2, SHIRT, [input(BOLT, 50)]);
  const progress = startProgress([bolts, shirts], { valuesStock: false, countsMoneyBack: false }, [], [], heldStock([]));
  assert.equal(bundleAt(shirts, 10, progress).cost, 50);
  useBundle(bolts, bundleAt(bolts, 10, progress), progress);
  const afterBolt = bundleAt(shirts, 10, progress);
  assert.deepEqual(afterBolt.fromStock.map(inputIdOf), [BOLT]);
  assert.equal(afterBolt.cost, 0);
});

test("materials you hold cost what they would sell for until they run out, and the held map passed in stays as it was", function usesHeldStock() {
  const bolts = candidate(1, BOLT, [input(LINEN, 10)]);
  const held = heldStock([[LINEN, 2, sells(8, 0, 1)]]);
  const progress = startProgress([bolts], { valuesStock: true, countsMoneyBack: false }, [], [], held);
  const first = bundleAt(bolts, 10, progress);
  assert.deepEqual(first.fromStock.map(inputIdOf), [LINEN]);
  assert.equal(first.cost, 0);
  assert.equal(first.stockValue, 8);
  useBundle(bolts, first, progress);
  assert.equal(progress.heldUsed, 8);
  const second = bundleAt(bolts, 10, progress);
  assert.equal(second.stockValue, 8);
  useBundle(bolts, second, progress);
  assert.equal(progress.heldUsed, 16);
  assert.equal(bundleAt(bolts, 10, progress).cost, 10);
  assert.equal(held.counts.get(LINEN), 2);
});

test("a held material worth more sold than its price in the recipe is bought instead", function sellsDearHeldStock() {
  const bolts = candidate(1, BOLT, [input(LINEN, 10)]);
  const progress = startProgress([bolts], { valuesStock: false, countsMoneyBack: false }, [], [], heldStock([[LINEN, 5, sells(12, 12, 10)]]));
  const bundle = bundleAt(bolts, 10, progress);
  assert.deepEqual(bundle.fromStock, []);
  assert.equal(bundle.cost, 10);
});

test("what the plan made is used before what you hold, and only the made part is valued", function usesMadeBeforeHeld() {
  const bolts = candidate(1, BOLT, [input(LINEN, 10)]);
  const shirts = candidate(2, SHIRT, [input(BOLT, 50)]);
  const progress = startProgress([bolts, shirts], { valuesStock: true, countsMoneyBack: false }, [], [], heldStock([[BOLT, 1, sells(0, 0, 0)]]));
  useBundle(bolts, bundleAt(bolts, 10, progress), progress);
  const shirt = bundleAt(shirts, 10, progress);
  assert.equal(shirt.stockValue, 50);
  useBundle(shirts, shirt, progress);
  assert.equal(progress.made.get(BOLT), 0);
  assert.equal(progress.held.get(BOLT), 1);
  const second = bundleAt(shirts, 10, progress);
  assert.equal(second.cost, 0);
  assert.equal(second.stockValue, 0);
});

test("a recipe's price at a skill is worked out once while nothing it uses changes", function reusesBundle() {
  const bolts = candidate(1, BOLT, [input(LINEN, 10)]);
  const shirts = candidate(2, SHIRT, [input(BOLT, 50)]);
  const progress = startProgress([bolts, shirts], { valuesStock: false, countsMoneyBack: false }, [], [], heldStock([]));
  const first = bundleAt(shirts, 10, progress);
  useBundle(shirts, first, progress);
  assert.notEqual(bundleAt(shirts, 10, progress), first);
  const again = bundleAt(bolts, 10, progress);
  assert.equal(bundleAt(bolts, 10, progress), again);
});
