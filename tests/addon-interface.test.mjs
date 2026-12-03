import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const { interfaceOfVersion, tocInterface } = createRequire(import.meta.url)("../tools/check-addon-interface.js");

test("a Forever build version gives the interface number the addon's .toc must carry", () => {
  assert.equal(interfaceOfVersion("1.60.1.71139"), 16001);
  assert.equal(interfaceOfVersion("1.61.0.80000"), 16100);
  assert.equal(interfaceOfVersion("1.60.12.80000"), 16012);
});

test("reads the addon's interface number, also from a CRLF .toc", () => {
  assert.equal(tocInterface("## Interface: 16001\r\n## Title: Upgradinator\r\n"), 16001);
  assert.equal(tocInterface(readFileSync("addons/Upgradinator/Upgradinator.toc", "utf8")), 16001);
  assert.throws(function withoutInterface() { tocInterface("## Title: Upgradinator\n"); });
});
