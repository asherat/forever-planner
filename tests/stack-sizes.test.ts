import test from "node:test";
import assert from "node:assert/strict";
import { stackSizes } from "../tools/build-stack-sizes.ts";
import type { WagoRow } from "../tools/wago.ts";

test("keeps the stack size of each crafting item and leaves out other items", function keepsCraftingItemStacks() {
  const sparse = [{ ID: "2589", Stackable: "20" }, { ID: "2840", Stackable: "200" }, { ID: "9999", Stackable: "20" }];
  assert.deepEqual(stackSizes(new Set(["2589", "2840"]), sparse), { 2589: 20, 2840: 200 });
});

test("an item that stacks to one keeps it, and one without a stack size is left out", function leavesOutItemsWithoutStacks() {
  const sparse: WagoRow[] = [{ ID: "1", Stackable: "1" }, { ID: "2", Stackable: "0" }, { ID: "3", Stackable: "" }, { ID: "4" }];
  assert.deepEqual(stackSizes(new Set(["1", "2", "3", "4", "5"]), sparse), { 1: 1 });
});
