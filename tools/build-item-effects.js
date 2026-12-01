const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { ROOT, latestBuild, wagoTable } = require("./wago.js");

const DATA_DIRECTORY = path.join(ROOT, "web", "public", "data");
const ITEMS_FILE = path.join(DATA_DIRECTORY, "items.js");
const OUTPUT_FILE = path.join(DATA_DIRECTORY, "item-effects.js");
const BUILD_SCRIPT = path.join(ROOT, "data", "build.py");
const SIMULATOR_CACHE = path.join(ROOT, "data", "cache", "wowsims");
const USER_AGENT = "forever-planner-data-builder";
const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;
const TRIGGER_DEPTH = 2;
const SCHOOL_DAMAGE = "2";
const APPLY_AURA = ["6", "27", "35"];
const HEALTH_LEECH = "9";
const EXTRA_ATTACKS = "19";
const TRIGGER_SPELL = "64";
const WEAPON_DAMAGE = ["17", "58", "121"];
const WEAPON_PERCENT_DAMAGE = "31";
const PERIODIC_DAMAGE = "3";
const PERIODIC_TRIGGER = "23";
const MOD_STAT = "29";
const MOD_ATTACK_POWER = "99";
const MOD_RANGED_ATTACK_POWER = "124";
const TARGET_SELF = "1";
const STAT_KEYS = ["STRENGTH", "AGILITY", "STAMINA", "INTELLECT", "SPIRIT"];
const CHANCE_ON_HIT = "Chance on hit";
const EQUIP_STATS = [
  { pattern: /^Equip: \+(\d+) Attack Power\.(?: This effect|$)/, stat: "ATTACK_POWER" },
  { pattern: /^Equip: Increases damage and healing done by magical spells and effects by up to (\d+)\./, stat: "SPELL_POWER" },
  { pattern: /^Equip: Your spells pierce (\d+) Magical Resistances\./, stat: "SPELL_PENETRATION" },
  { pattern: /^Equip: Restores (\d+) Mana per 5 sec\./, stat: "MANA_REGENERATION" },
  { pattern: /^Equip: Increase the Spirit of nearby party members by (\d+)\./, stat: "SPIRIT" }
];
const FERAL_ATTACK_POWER = /^Equip: \+(\d+) Attack Power in Cat, Bear, and Dire Bear forms only\./;
const WEAPON_HIT_DAMAGE = /^Equip: Adds (\d+) \w+ damage to your (?:weapon|melee) attacks?\./;
const MELEE_CHANCE_DAMAGE = /^Equip: (\d+)% chance of dealing (\d+) to (\d+) \w+ damage on a successful melee attack\./;

function plannerItems() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(ITEMS_FILE, "utf8"), context);
  return context.window.FOREVER_ITEMS;
}

function simulatorCommit() {
  const match = fs.readFileSync(BUILD_SCRIPT, "utf8").match(/^SIMULATOR_COMMIT = "([0-9a-f]+)"/m);
  if (match === null) {
    throw new Error("No SIMULATOR_COMMIT in data/build.py");
  }
  return match[1];
}

async function simulatorDatabase() {
  const commit = simulatorCommit();
  const file = path.join(SIMULATOR_CACHE, commit, "db.json");
  if (!fs.existsSync(file)) {
    const url = "https://raw.githubusercontent.com/wowsims/forever/" + commit + "/assets/database/db.json";
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) {
      throw new Error("Download failed with " + response.status + ": " + url);
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await response.text());
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function groupBy(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    const list = groups.get(row[key]) || [];
    list.push(row);
    groups.set(row[key], list);
  }
  return groups;
}

function oneDecimal(value) {
  return Math.round(value * 10) / 10;
}

function spellReader(effects, miscs, durations) {
  const effectsBySpell = groupBy(effects, "SpellID");
  const durationIndexBySpell = new Map();
  for (const misc of miscs) {
    durationIndexBySpell.set(misc.SpellID, misc.DurationIndex);
  }
  const durationById = new Map();
  for (const duration of durations) {
    durationById.set(duration.ID, Number(duration.Duration));
  }
  function durationMilliseconds(spellId) {
    return durationById.get(durationIndexBySpell.get(spellId)) || 0;
  }
  function readSpell(spellId, depth, outcome, times) {
    const triggers = [];
    for (const effect of effectsBySpell.get(String(spellId)) || []) {
      const points = Number(effect.EffectBasePointsF);
      if (effect.Effect === SCHOOL_DAMAGE || effect.Effect === HEALTH_LEECH) {
        outcome.damage += points * times;
      } else if (effect.Effect === EXTRA_ATTACKS) {
        outcome.weaponHits += points * times;
      } else if (WEAPON_DAMAGE.indexOf(effect.Effect) !== -1) {
        outcome.weaponHits += times;
        outcome.damage += points * times;
      } else if (effect.Effect === WEAPON_PERCENT_DAMAGE) {
        outcome.weaponHits += points / 100 * times;
      } else if (effect.Effect === TRIGGER_SPELL) {
        triggers.push(effect.EffectTriggerSpell);
      } else if (APPLY_AURA.indexOf(effect.Effect) !== -1) {
        readAura(effect, spellId, points, outcome, depth, times);
      }
    }
    if (outcome.damage === 0 && outcome.buffs.length === 0 && outcome.weaponHits === 0 && depth < TRIGGER_DEPTH) {
      for (const triggered of triggers) {
        readSpell(triggered, depth + 1, outcome, times);
      }
    }
    return outcome;
  }
  function readAura(effect, spellId, points, outcome, depth, times) {
    const seconds = durationMilliseconds(String(spellId)) / MILLISECONDS_PER_SECOND;
    const ticks = Math.floor(seconds * MILLISECONDS_PER_SECOND / Number(effect.EffectAuraPeriod));
    if (effect.EffectAura === PERIODIC_DAMAGE && Number(effect.EffectAuraPeriod) > 0) {
      outcome.damage += points * ticks * times;
      return;
    }
    if (effect.EffectAura === PERIODIC_TRIGGER && Number(effect.EffectAuraPeriod) > 0 && depth < TRIGGER_DEPTH) {
      readSpell(effect.EffectTriggerSpell, depth + 1, outcome, ticks * times);
      return;
    }
    if (points <= 0 || effect.ImplicitTarget_0 !== TARGET_SELF || seconds <= 0) {
      return;
    }
    if (effect.EffectAura === MOD_STAT && STAT_KEYS[Number(effect.EffectMiscValue_0)]) {
      outcome.buffs.push({ stat: STAT_KEYS[Number(effect.EffectMiscValue_0)], amount: points, seconds: seconds });
    } else if (effect.EffectAura === MOD_ATTACK_POWER) {
      outcome.buffs.push({ stat: "ATTACK_POWER", amount: points, seconds: seconds });
    } else if (effect.EffectAura === MOD_RANGED_ATTACK_POWER) {
      outcome.buffs.push({ stat: "RANGED_ATTACK_POWER", amount: points, seconds: seconds });
    }
  }
  return function spellOutcome(spellId) {
    return readSpell(String(spellId), 0, { damage: 0, weaponHits: 0, buffs: [] }, 1);
  };
}

function procsPerSecond(proc, item) {
  if (proc.ppm) {
    return proc.ppm / SECONDS_PER_MINUTE;
  }
  if (proc.procChance && item.weapon && item.weapon.speed > 0) {
    return proc.procChance / item.weapon.speed;
  }
  return 0;
}

function averageWeaponHit(item) {
  return (item.weapon.minimumDamage + item.weapon.maximumDamage) / 2;
}

function procEntry(outcome, perSecond, item) {
  const entry = { perMinute: oneDecimal(perSecond * SECONDS_PER_MINUTE) };
  if (item.weapon && (outcome.damage > 0 || outcome.weaponHits > 0)) {
    entry.damage = oneDecimal(outcome.damage + outcome.weaponHits * averageWeaponHit(item));
    entry.damagePerSecond = oneDecimal(entry.damage * perSecond);
    if (outcome.weaponHits > 0) {
      entry.weaponHits = oneDecimal(outcome.weaponHits);
    }
  }
  if (outcome.buffs.length > 0) {
    entry.stats = {};
    entry.buffs = outcome.buffs;
    for (const buff of outcome.buffs) {
      const uptime = 1 - Math.exp(-perSecond * buff.seconds);
      entry.stats[buff.stat] = oneDecimal((entry.stats[buff.stat] || 0) + buff.amount * uptime);
    }
  }
  if (entry.damagePerSecond === undefined && entry.stats === undefined) {
    return null;
  }
  return entry;
}

function equipEntry(effect, item) {
  for (const rule of EQUIP_STATS) {
    const match = effect.match(rule.pattern);
    if (match !== null && (item.stats || {})[rule.stat] === undefined) {
      return { stats: { [rule.stat]: Number(match[1]) } };
    }
  }
  if (FERAL_ATTACK_POWER.test(effect)) {
    return { inStats: true };
  }
  const hit = effect.match(WEAPON_HIT_DAMAGE);
  if (hit !== null && item.weapon && item.weapon.speed > 0) {
    return { damage: Number(hit[1]), perMinute: oneDecimal(SECONDS_PER_MINUTE / item.weapon.speed), damagePerSecond: oneDecimal(Number(hit[1]) / item.weapon.speed) };
  }
  const chance = effect.match(MELEE_CHANCE_DAMAGE);
  if (chance !== null && item.weapon && item.weapon.speed > 0) {
    const perSecond = Number(chance[1]) / 100 / item.weapon.speed;
    const damage = (Number(chance[2]) + Number(chance[3])) / 2;
    return { damage: oneDecimal(damage), perMinute: oneDecimal(perSecond * SECONDS_PER_MINUTE), damagePerSecond: oneDecimal(damage * perSecond) };
  }
  return null;
}

function isChanceOnHit(effect) {
  return effect.startsWith(CHANCE_ON_HIT);
}

function hasProc(itemEffect) {
  return Boolean(itemEffect.proc);
}

function itemEffectEntries(item, simulatorItem, spellOutcome) {
  const entries = {};
  const procTexts = (item.effects || []).filter(isChanceOnHit);
  const procs = ((simulatorItem && simulatorItem.itemEffects) || []).filter(hasProc);
  procs.forEach(function addProc(itemEffect, position) {
    const text = procTexts[position];
    const perSecond = procsPerSecond(itemEffect.proc, item);
    if (text === undefined || perSecond <= 0) {
      return;
    }
    const entry = procEntry(spellOutcome(itemEffect.buffId), perSecond, item);
    if (entry !== null) {
      entries[text] = entry;
    }
  });
  for (const effect of item.effects || []) {
    const entry = equipEntry(effect, item);
    if (entry !== null) {
      entries[effect] = entry;
    }
  }
  return entries;
}

async function main() {
  const build = await latestBuild();
  const spellOutcome = spellReader(await wagoTable("SpellEffect", build), await wagoTable("SpellMisc", build), await wagoTable("SpellDuration", build));
  const database = await simulatorDatabase();
  const simulatorItems = new Map(database.items.map(function byId(item) {
    return [item.id, item];
  }));
  const output = {};
  let counted = 0;
  for (const item of plannerItems()) {
    if (!item.effects || item.effects.length === 0) {
      continue;
    }
    const entries = itemEffectEntries(item, simulatorItems.get(item.id), spellOutcome);
    if (Object.keys(entries).length > 0) {
      output[item.id] = entries;
      counted += Object.keys(entries).length;
    }
  }
  fs.writeFileSync(OUTPUT_FILE, "window.FOREVER_ITEM_EFFECTS = " + JSON.stringify(output) + ";\n");
  console.error("Wrote " + counted + " counted effects of " + Object.keys(output).length + " items to " + path.relative(ROOT, OUTPUT_FILE));
}

main();
