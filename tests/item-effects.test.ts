import test from "node:test";
import assert from "node:assert/strict";
import { countedItemEffects } from "../tools/build-item-effects.ts";
import type { GameEffectFiles } from "../tools/build-item-effects.ts";
import type { WagoRow } from "../tools/wago.ts";
import type { SimulatorDatabase, SimulatorItem, SimulatorProc } from "../tools/wowsims.ts";
import type { CountedEffect, Item } from "../web/src/types.ts";

interface UseEffect {
  itemId: number;
  spellId: number;
  cooldownSeconds: number;
  triggerType?: string;
}

const SCHOOL_DAMAGE = "2";
const APPLY_AURA = "6";
const HEALTH_LEECH = "9";
const HEAL = "10";
const WEAPON_DAMAGE = "17";
const EXTRA_ATTACKS = "19";
const SUMMON = "28";
const ENERGIZE = "30";
const WEAPON_PERCENT_DAMAGE = "31";
const TRIGGER_SPELL = "64";
const PERIODIC_DAMAGE = "3";
const MOD_DAMAGE_DONE = "13";
const PERIODIC_TRIGGER = "23";
const MOD_STAT = "29";
const CASTING_SPEED = "65";
const MOD_ATTACK_POWER = "99";
const MOD_RANGED_ATTACK_POWER = "124";
const MOD_HEALING_DONE = "135";
const RANGED_SPEED = "140";
const MELEE_SPEED = "319";
const SELF = "1";
const ENEMY = "6";
const AGILITY = "1";
const ALL_STATS = "-1";
const MAGIC_SCHOOLS = "126";
const FIRE_SCHOOL = "4";
const MANA = "0";
const RAGE = "1";
const ON_EQUIP = "1";
const PROC_TEXT = "Chance on hit: Does something.";

function itemOf(id: number, effects: string[], fields?: Partial<Item>): Item {
  return Object.assign({ id: id, name: "Test item " + id, quality: "RARE", slot: "TRINKET", itemSubclass: "Miscellaneous", stats: {}, effects: effects }, fields);
}

function spellEffect(spellId: number, effect: string, points: number, fields?: WagoRow): WagoRow {
  return Object.assign({ SpellID: String(spellId), Effect: effect, EffectBasePointsF: String(points), EffectAura: "0", EffectAuraPeriod: "0", EffectMiscValue_0: "0", ImplicitTarget_0: SELF, EffectTriggerSpell: "0" }, fields);
}

function auraEffect(spellId: number, aura: string, points: number, fields?: WagoRow): WagoRow {
  return spellEffect(spellId, APPLY_AURA, points, Object.assign({ EffectAura: aura }, fields));
}

function triggerEffect(spellId: number, triggeredSpellId: number): WagoRow {
  return spellEffect(spellId, TRIGGER_SPELL, 0, { EffectTriggerSpell: String(triggeredSpellId) });
}

function gameFiles(spellEffects: WagoRow[], secondsBySpell: Record<string, number>, useEffects: UseEffect[]): GameEffectFiles {
  const spellMiscs: WagoRow[] = [];
  const spellDurations: WagoRow[] = [];
  for (const spellId of Object.keys(secondsBySpell)) {
    spellMiscs.push({ SpellID: spellId, DurationIndex: "9" + spellId });
    spellDurations.push({ ID: "9" + spellId, Duration: String(secondsBySpell[spellId] * 1000) });
  }
  const itemEffects: WagoRow[] = [];
  const itemEffectLinks: WagoRow[] = [];
  useEffects.forEach(function addUseEffect(useEffect, position) {
    const itemEffectId = String(position + 1);
    itemEffects.push({ ID: itemEffectId, SpellID: String(useEffect.spellId), TriggerType: useEffect.triggerType || "0", CoolDownMSec: String(useEffect.cooldownSeconds * 1000) });
    itemEffectLinks.push({ ItemID: String(useEffect.itemId), ItemEffectID: itemEffectId });
  });
  return { spellEffects: spellEffects, spellMiscs: spellMiscs, spellDurations: spellDurations, itemEffects: itemEffects, itemEffectLinks: itemEffectLinks };
}

function procItem(itemId: number, buffId: number, proc: SimulatorProc): SimulatorItem {
  return { id: itemId, itemEffects: [{ buffId: buffId, proc: proc }] };
}

function simulatorOf(items: SimulatorItem[]): SimulatorDatabase {
  return { items: items };
}

function procEffect(spellEffects: WagoRow[], secondsBySpell: Record<string, number>, proc: SimulatorProc, buffId: number): CountedEffect | undefined {
  const output = countedItemEffects([itemOf(1, [PROC_TEXT])], simulatorOf([procItem(1, buffId, proc)]), gameFiles(spellEffects, secondsBySpell, []));
  if (output[1] === undefined) {
    return undefined;
  }
  return output[1][PROC_TEXT];
}

test("a proc with procs per minute keeps that rate, which wins over a chance per hit", function procsPerMinuteWin() {
  const damage = [spellEffect(100, SCHOOL_DAMAGE, 100)];
  assert.deepEqual(procEffect(damage, {}, { ppm: 2, procChance: 0.1 }, 100), { ppm: 2, damage: 100 });
});

test("a proc with a chance per hit keeps the chance, and its internal cooldown in seconds", function chancePerHitWithCooldown() {
  const damage = [spellEffect(100, SCHOOL_DAMAGE, 100)];
  assert.deepEqual(procEffect(damage, {}, { procChance: 0.05, icdMs: 45000 }, 100), { perHit: 0.05, icdSeconds: 45, damage: 100 });
});

test("a proc without a rate, or whose spell heals, summons, debuffs the target or gives mana, is left out", function procsNotCounted() {
  const spellEffects = [
    spellEffect(100, SCHOOL_DAMAGE, 100),
    spellEffect(101, HEAL, 300),
    spellEffect(102, SUMMON, 1),
    auraEffect(103, MOD_STAT, -50, { EffectMiscValue_0: AGILITY, ImplicitTarget_0: ENEMY }),
    auraEffect(104, MOD_STAT, 50, { EffectMiscValue_0: AGILITY, ImplicitTarget_0: ENEMY }),
    spellEffect(105, ENERGIZE, 100, { EffectMiscValue_0: MANA })
  ];
  const seconds = { 103: 10, 104: 10 };
  assert.equal(procEffect(spellEffects, seconds, {}, 100), undefined);
  for (const spellId of [101, 102, 103, 104, 105]) {
    assert.equal(procEffect(spellEffects, seconds, { ppm: 1 }, spellId), undefined, "spell " + spellId);
  }
});

test("a proc's buffs on yourself count their amount and how long they last", function selfBuffsCount() {
  const spellEffects = [
    auraEffect(200, MOD_STAT, 50, { EffectMiscValue_0: AGILITY }),
    auraEffect(200, MOD_ATTACK_POWER, 100),
    auraEffect(200, MOD_RANGED_ATTACK_POWER, 120)
  ];
  assert.deepEqual(procEffect(spellEffects, { 200: 15 }, { ppm: 1 }, 200), {
    ppm: 1,
    buffs: [{ stat: "AGILITY", amount: 50, seconds: 15 }, { stat: "ATTACK_POWER", amount: 100, seconds: 15 }, { stat: "RANGED_ATTACK_POWER", amount: 120, seconds: 15 }]
  });
});

test("a buff that never ends, raises all stats, raises one school's damage or speeds up more than tenfold is left out", function buffsNotCounted() {
  const spellEffects = [
    auraEffect(210, MOD_ATTACK_POWER, 100),
    auraEffect(211, MOD_STAT, 10, { EffectMiscValue_0: ALL_STATS }),
    auraEffect(212, MOD_DAMAGE_DONE, 30, { EffectMiscValue_0: FIRE_SCHOOL }),
    auraEffect(213, MELEE_SPEED, 1001)
  ];
  for (const spellId of [210, 211, 212, 213]) {
    assert.equal(procEffect(spellEffects, { 211: 10, 212: 10, 213: 10 }, { ppm: 1 }, spellId), undefined, "spell " + spellId);
  }
});

test("spell damage and healing of one amount become spell power, and equal melee and ranged speed become attack speed", function buffsMerge() {
  const merging = [
    auraEffect(300, MOD_DAMAGE_DONE, 40, { EffectMiscValue_0: MAGIC_SCHOOLS }),
    auraEffect(300, MOD_HEALING_DONE, 40),
    auraEffect(300, MELEE_SPEED, 10),
    auraEffect(300, RANGED_SPEED, 10)
  ];
  assert.deepEqual(procEffect(merging, { 300: 10 }, { ppm: 1 }, 300), {
    ppm: 1,
    buffs: [{ stat: "SPELL_POWER", amount: 40, seconds: 10 }, { stat: "ATTACK_SPEED_PERCENT", amount: 10, seconds: 10 }]
  });
  const apart = [
    auraEffect(301, MOD_DAMAGE_DONE, 40, { EffectMiscValue_0: MAGIC_SCHOOLS }),
    auraEffect(301, MOD_HEALING_DONE, 75),
    auraEffect(301, CASTING_SPEED, 5)
  ];
  assert.deepEqual(procEffect(apart, { 301: 10 }, { ppm: 1 }, 301), {
    ppm: 1,
    buffs: [{ stat: "SPELL_DAMAGE_DONE", amount: 40, seconds: 10 }, { stat: "SPELL_HEALING_DONE", amount: 75, seconds: 10 }, { stat: "CASTING_SPEED_PERCENT", amount: 5, seconds: 10 }]
  });
});

test("damage over time counts every tick, and a periodic trigger counts its triggered spell once a tick", function periodicEffects() {
  const spellEffects = [
    auraEffect(400, PERIODIC_DAMAGE, 10, { EffectAuraPeriod: "3000", ImplicitTarget_0: ENEMY }),
    auraEffect(401, PERIODIC_TRIGGER, 0, { EffectAuraPeriod: "2000", EffectTriggerSpell: "402" }),
    spellEffect(402, SCHOOL_DAMAGE, 20)
  ];
  const seconds = { 400: 12, 401: 10 };
  assert.deepEqual(procEffect(spellEffects, seconds, { ppm: 1 }, 400), { ppm: 1, damage: 40 });
  assert.deepEqual(procEffect(spellEffects, seconds, { ppm: 1 }, 401), { ppm: 1, damage: 100 });
});

test("extra attacks and weapon strikes count as weapon hits, a leech as damage, rounded to one decimal", function weaponHits() {
  const spellEffects = [
    spellEffect(500, EXTRA_ATTACKS, 1),
    spellEffect(501, WEAPON_DAMAGE, 15),
    spellEffect(502, WEAPON_PERCENT_DAMAGE, 33),
    spellEffect(503, HEALTH_LEECH, 12.34)
  ];
  assert.deepEqual(procEffect(spellEffects, {}, { ppm: 1 }, 500), { ppm: 1, weaponHits: 1 });
  assert.deepEqual(procEffect(spellEffects, {}, { ppm: 1 }, 501), { ppm: 1, weaponHits: 1, damage: 15 });
  assert.deepEqual(procEffect(spellEffects, {}, { ppm: 1 }, 502), { ppm: 1, weaponHits: 0.3 });
  assert.deepEqual(procEffect(spellEffects, {}, { ppm: 1 }, 503), { ppm: 1, damage: 12.3 });
});

test("a spell that only triggers others counts what they do, at most two steps deep", function triggeredSpells() {
  const spellEffects = [
    triggerEffect(600, 601), triggerEffect(601, 602), spellEffect(602, SCHOOL_DAMAGE, 30),
    triggerEffect(610, 611), triggerEffect(611, 612), triggerEffect(612, 613), spellEffect(613, SCHOOL_DAMAGE, 30),
    spellEffect(620, SCHOOL_DAMAGE, 10), triggerEffect(620, 621), auraEffect(621, MOD_ATTACK_POWER, 100)
  ];
  const seconds = { 621: 10 };
  assert.deepEqual(procEffect(spellEffects, seconds, { ppm: 1 }, 600), { ppm: 1, damage: 30 });
  assert.equal(procEffect(spellEffects, seconds, { ppm: 1 }, 610), undefined);
  assert.deepEqual(procEffect(spellEffects, seconds, { ppm: 1 }, 620), { ppm: 1, damage: 10 });
});

test("a Use: effect with a cooldown counts its buff, and the mana it gives you, every cooldown", function useEffectsCount() {
  const buffText = "Use: Increases attack power by 200 for 20 sec.";
  const manaText = "Use: Restores 500 mana.";
  const spellEffects = [auraEffect(700, MOD_ATTACK_POWER, 200), spellEffect(701, ENERGIZE, 500, { EffectMiscValue_0: MANA })];
  const files = gameFiles(spellEffects, { 700: 20 }, [{ itemId: 7, spellId: 700, cooldownSeconds: 120 }, { itemId: 7, spellId: 701, cooldownSeconds: 300 }]);
  assert.deepEqual(countedItemEffects([itemOf(7, [buffText, manaText])], simulatorOf([]), files), {
    7: {
      [buffText]: { everySeconds: 120, buffs: [{ stat: "ATTACK_POWER", amount: 200, seconds: 20 }] },
      [manaText]: { everySeconds: 300, mana: 500 }
    }
  });
});

test("a Use: effect without a cooldown, on equip, or that only deals damage or gives rage, is left out", function useEffectsNotCounted() {
  const spellEffects = [
    auraEffect(710, MOD_ATTACK_POWER, 200),
    spellEffect(711, SCHOOL_DAMAGE, 300),
    spellEffect(712, ENERGIZE, 20, { EffectMiscValue_0: RAGE })
  ];
  const files = gameFiles(spellEffects, { 710: 20 }, [
    { itemId: 71, spellId: 710, cooldownSeconds: 0 },
    { itemId: 72, spellId: 710, cooldownSeconds: 120, triggerType: ON_EQUIP },
    { itemId: 73, spellId: 711, cooldownSeconds: 60 },
    { itemId: 74, spellId: 712, cooldownSeconds: 60 }
  ]);
  const items = [itemOf(71, ["Use: Shout."]), itemOf(72, ["Use: Shout."]), itemOf(73, ["Use: Throw a bomb."]), itemOf(74, ["Use: Get angry."])];
  assert.deepEqual(countedItemEffects(items, simulatorOf([]), files), {});
});

test("Equip: lines count as stats the item lacks, feral attack power as already in its stats, and weapon damage on every or some hits", function equipLines() {
  const effects = [
    "Equip: +30 Attack Power.",
    "Equip: Restores 4 Mana per 5 sec.",
    "Equip: +50 Attack Power in Cat, Bear, and Dire Bear forms only.",
    "Equip: Adds 3 Fire damage to your melee attacks.",
    "Equip: 5% chance of dealing 10 to 21 Nature damage on a successful melee attack.",
    "Equip: Improves your chance to get a critical strike by 1%."
  ];
  assert.deepEqual(countedItemEffects([itemOf(8, effects)], simulatorOf([]), gameFiles([], {}, [])), {
    8: {
      [effects[0]]: { stats: { ATTACK_POWER: 30 } },
      [effects[1]]: { stats: { MANA_REGENERATION: 4 } },
      [effects[2]]: { inStats: true },
      [effects[3]]: { perHit: 1, damage: 3 },
      [effects[4]]: { perHit: 0.05, damage: 15.5 }
    }
  });
});

test("an Equip: stat the item's stats already hold isn't counted twice, and items without effects are left out", function equipStatInStats() {
  const items = [itemOf(9, ["Equip: +30 Attack Power."], { stats: { ATTACK_POWER: 30 } }), itemOf(10, [])];
  assert.deepEqual(countedItemEffects(items, simulatorOf([procItem(10, 100, { ppm: 1 })]), gameFiles([spellEffect(100, SCHOOL_DAMAGE, 100)], {}, [])), {});
});
