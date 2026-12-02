import test from "node:test";
import assert from "node:assert/strict";
import { TSM as tsm, tsmItemId } from "../web/src/tsm.ts";

function toBase32(value) {
  return value.toString(32).toUpperCase();
}

const appData = [
  'select(2, ...).LoadData("AUCTIONDB_REGION_STAT","Forever-EU",[[return {downloadTime=1795652983,fields={"itemString","regionMarketValue"},data={{4304,' + toBase32(4500) + '},{4291,' + toBase32(300) + '}}}]]) --<x>',
  'select(2, ...).LoadData("AUCTIONDB_NON_COMMODITY_DATA","PvP-Horde",[[return {downloadTime=1795695716,fields={"itemString","minBuyout","numAuctions","marketValueRecent"},data={{4304,' + toBase32(4000) + ',' + toBase32(40) + ',' + toBase32(4200) + '}}}]]) --<x>',
  'select(2, ...).LoadData("AUCTIONDB_NON_COMMODITY_DATA","PvP-Alliance",[[return {downloadTime=1795695716,fields={"itemString","minBuyout","numAuctions","marketValueRecent"},data={{4304,' + toBase32(99999) + ',1,1}}}]]) --<x>',
  'select(2, ...).LoadData("APP_INFO","Global",[[return {version="1.0.15"}]]) --<x>'
].join("\r\n");

test("reads base-32 prices for the character's ruleset and faction", () => {
  const result = tsm.readPrices(appData, "PvP", "Horde");
  assert.equal(result.scope, "PvP-Horde");
  assert.equal(result.prices[4304].minBuyout, 4000);
  assert.equal(result.prices[4304].numAuctions, 40);
  assert.equal(result.prices[4304].marketValueRecent, 4200);
});

test("leaves out region averages, which mix every ruleset and faction", () => {
  const result = tsm.readPrices(appData, "PvP", "Horde");
  assert.equal(result.prices[4304].regionMarketValue, undefined);
  assert.equal(result.prices[4291], undefined);
});

test("reads only the sale rate and daily sales from the region's sale data, never its prices", () => {
  const withSales = appData + "\r\n" + 'select(2, ...).LoadData("AUCTIONDB_REGION_SALE","Forever-EU",[[return {downloadTime=1795652983,fields={"itemString","regionSale","regionSoldPerDay","regionSalePercent"},data={{4304,' + toBase32(5000) + ',' + toBase32(24765) + ',' + toBase32(381) + '}}}]]) --<x>';
  const result = tsm.readPrices(withSales, "PvP", "Horde");
  assert.equal(result.saleRates[4304], 0.381);
  assert.equal(result.soldPerDay[4304], 24.765);
  assert.equal(result.prices[4304].regionSale, undefined);
  assert.equal(result.prices[4304].minBuyout, 4000);
});

const DISENCHANT_FILE = [
  "local Disenchant = LibTSMData:Init(\"Disenchant\")",
  "DATA.Vanilla = {",
  "	[\"i:10940\"] = {",
  "		sourceInfo = {",
  "			{class = Disenchant.ITEM_CLASSES.ARMOR, quality = 2, minItemLevel = 5, maxItemLevel = 15, matRate = 0.800, minAmount = 1, maxAmount = 2, amountOfMats = 9.000},",
  "		},",
  "	},",
  "}",
  "DATA.Forever = {",
  "	[\"i:10940\"] = { -- Strange Dust",
  "		minLevel = 1,",
  "		sourceInfo = {",
  "			{class = Disenchant.ITEM_CLASSES.ARMOR, quality = 2, minItemLevel = 5, maxItemLevel = 15, matRate = 0.800, minAmount = 1, maxAmount = 2, amountOfMats = 1.200},",
  "			{class = Disenchant.ITEM_CLASSES.WEAPON, quality = 2, minItemLevel = 5, maxItemLevel = 15, matRate = 0.200, minAmount = 1, maxAmount = 2, amountOfMats = 0.300},",
  "		},",
  "	},",
  "	[\"i:10938\"] = { -- Lesser Magic Essence",
  "		sourceInfo = {",
  "			{class = Disenchant.ITEM_CLASSES.ARMOR, quality = 2, minItemLevel = 5, maxItemLevel = 15, matRate = 0.200, minAmount = 1, maxAmount = 2, amountOfMats = 0.300},",
  "		},",
  "	},",
  "}",
  "DATA.Retail = {}"
].join("\r\n");

test("reads TSM's WoW Forever disenchant table and the items that can't be disenchanted", () => {
  const table = tsm.readDisenchanting(DISENCHANT_FILE, "NonDisenchantable.All = {\r\n\t[\"i:38\"] = true,\r\n\t[\"i:2105\"] = true,\r\n}");
  assert.deepEqual(table.materials.map(function idOf(material) { return material.itemId; }), [10940, 10938]);
  assert.deepEqual(table.materials[0].sources, [
    { kind: "armor", quality: 2, minItemLevel: 5, maxItemLevel: 15, amount: 1.2 },
    { kind: "weapon", quality: 2, minItemLevel: 5, maxItemLevel: 15, amount: 0.3 }
  ]);
  assert.deepEqual(table.excluded, [38, 2105]);
});

test("ignores another faction's auction house", () => {
  const result = tsm.readPrices(appData, "PvP", "Horde");
  assert.notEqual(result.prices[4304].minBuyout, 99999);
});

test("has no prices when the ruleset and faction have no auction house data", () => {
  const result = tsm.readPrices(appData, "Normal", "Orcs");
  assert.equal(result.scope, null);
  assert.deepEqual(result.prices, {});
});

test("rejects a file without TSM price data", () => {
  assert.throws(() => tsm.readPrices("hello\r\nworld", "PvP", "Horde"));
});

const savedVariables = [
  "TradeSkillMasterDB = {",
  '\t["g@ @coreOptions@minimapIcon"] = {',
  '\t\t["hide"] = false,',
  "\t},",
  '\t["s@Asherat Vaelthorn - Horde - PvP@internalData@bagQuantity"] = {',
  '\t\t["i:4234"] = 28,',
  '\t\t["i:8169::"] = 3,',
  "\t},",
  '\t["s@Asherat Vaelthorn - Horde - PvP@internalData@bankQuantity"] = {',
  '\t\t["i:4234"] = 73,',
  "\t},",
  '\t["s@Asherat Vaelthorn - Horde - PvP@internalData@money"] = 203512,',
  '\t["s@Asherat Vaelthorn - Horde - PvP@internalData@playerProfessions"] = {',
  '\t\t["Leatherworking"] = {',
  '\t\t\t["level"] = 165,',
  '\t\t\t["maxLevel"] = 225,',
  "\t\t},",
  "\t},",
  '\t["s@Moozarello Milkforge - Horde - Normal@internalData@bagQuantity"] = {',
  '\t\t["i:4234"] = 50,',
  "\t},",
  "}"
].join("\r\n");

test("parses inventory from a Windows-style SavedVariables file", () => {
  const characters = tsm.parseInventory(savedVariables);
  assert.deepEqual(Object.keys(characters).sort(), ["Asherat Vaelthorn", "Moozarello Milkforge"]);
  const asherat = characters["Asherat Vaelthorn"];
  assert.equal(asherat.bags[4234], 28);
  assert.equal(asherat.bags[8169], 3);
  assert.equal(asherat.bank[4234], 73);
  assert.equal(asherat.money, 203512);
  assert.equal(asherat.ruleset, "PvP");
  assert.equal(asherat.faction, "Horde");
  assert.deepEqual(JSON.parse(JSON.stringify(asherat.professions)), [{ name: "Leatherworking", level: 165, maxLevel: 225 }]);
  assert.equal(characters["Moozarello Milkforge"].ruleset, "Normal");
});

test("counts mail that was sent but not collected yet as already in the mailbox", () => {
  const withPendingMail = [
    "TradeSkillMasterDB = {",
    '\t["s@Asherat Vaelthorn - Horde - PvP@internalData@mailQuantity"] = {',
    '\t\t["i:4234"] = 2,',
    "\t},",
    '\t["f@internalData@pendingMail"] = 102,',
    '\t["f@Horde - PvP@internalData@pendingMail"] = {',
    '\t\t["Asherat Vaelthorn"] = {',
    '\t\t\t["i:4234"] = 5,',
    "\t\t},",
    '\t\t["Gominolo Azul"] = {',
    '\t\t\t["i:2841"] = 33,',
    "\t\t},",
    '\t\t["Asherat Soulrender"] = {',
    "\t\t},",
    "\t},",
    "}"
  ].join("\r\n");
  const characters = tsm.parseInventory(withPendingMail);
  assert.equal(characters["Asherat Vaelthorn"].mail[4234], 2 + 5);
  assert.equal(characters["Gominolo Azul"].mail[2841], 33);
  assert.deepEqual([characters["Gominolo Azul"].faction, characters["Gominolo Azul"].ruleset], ["Horde", "PvP"]);
  assert.equal(characters["Asherat Soulrender"], undefined);
});

test("parses inventory with Unix line endings too", () => {
  const characters = tsm.parseInventory(savedVariables.replace(/\r\n/g, "\n"));
  assert.equal(characters["Asherat Vaelthorn"].bank[4234], 73);
});

test("skips WoW's index comments and keeps going after a broken section", () => {
  const withComments = [
    "TradeSkillMasterDB = {",
    '["s@Gominolo Azul - Horde - PvP@internalData@bagQuantity"] = {',
    '["i:2589"] = 12, -- [1]',
    "},",
    '["s@Gominolo Azul - Horde - PvP@internalData@bankQuantity"] = {',
    '["i:2589"] = = broken,',
    "},",
    '["s@Gominolo Azul - Horde - PvP@internalData@money"] = 500,',
    "}"
  ].join("\r\n");
  const characters = tsm.parseInventory(withComments);
  assert.equal(characters["Gominolo Azul"].bags[2589], 12);
  assert.equal(characters["Gominolo Azul"].money, 500);
});

test("does not borrow another ruleset's auction house for the same faction", () => {
  const result = tsm.readPrices(appData, "Normal", "Horde");
  assert.equal(result.scope, null);
});

test("skips item-level variants and short rows instead of inventing prices", () => {
  assert.equal(tsmItemId("i:285282::i1"), null);
  assert.equal(tsmItemId("i:4304"), 4304);
  const shortRow = 'select(2, ...).LoadData("AUCTIONDB_NON_COMMODITY_DATA","PvP-Horde",[[return {downloadTime=1,fields={"itemString","minBuyout","numAuctions"},data={{4304,' + (4500).toString(32) + '}}}]]) --<x>';
  const result = tsm.readPrices(shortRow, "PvP", "Horde");
  assert.deepEqual(Object.keys(result.prices[4304]), ["minBuyout"]);
});
