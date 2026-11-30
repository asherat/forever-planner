import test from "node:test";
import assert from "node:assert/strict";
import "./helpers/realm.mjs";
import { parseTooltipRequirements } from "../web/src/tooltip-checks.ts";

test("reads reputation requirements from a Wowhead tooltip", () => {
  globalThis.FOREVER_REPUTATIONS = { "Warsong Outriders": { id: 889, side: "HORDE" } };
  const html = "<table><tr><td>Rune of Duty<br>Requires&nbsp;Warsong Outriders - Friendly<br>Requires Nobody Known - Exalted</td></tr></table>";
  assert.deepEqual(parseTooltipRequirements(html), [{ factionId: 889, side: "HORDE", tier: 4, text: "Requires Warsong Outriders - Friendly" }]);
  assert.deepEqual(parseTooltipRequirements("<b>No requirements</b>"), []);
});
