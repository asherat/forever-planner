import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_SCRIPTS = ["zones.js", "npc-zones.js", "recipes.js", "crafting-items.js", "stack-sizes.js", "training-costs.js", "vendor-stock.js", "recipe-levels.js", "tools.js", "craft-products.js"];
const CRAFTING = ["Alchemy", "Blacksmithing", "Enchanting", "Engineering", "Leatherworking", "Tailoring", "Cooking", "First Aid"];
const LAST_SKILL = 300;

const wowFolder = process.argv[2];
const outputFile = process.argv[3] || path.join(os.tmpdir(), "forever-planner-plan-review.txt");
if (!wowFolder) {
  console.error("Usage: node tools/review-profession-plans.mjs \"<WoW folder>\" [output file]");
  process.exit(1);
}

function moduleUrl(relative) {
  return pathToFileURL(path.join(ROOT, relative)).href;
}

function fileHandle(full, name) {
  return {
    kind: "file",
    name: name,
    async getFile() {
      const stat = fs.statSync(full);
      return { name: name, lastModified: stat.mtimeMs, async text() { return fs.readFileSync(full, "utf8"); } };
    }
  };
}

function directoryHandle(full, name) {
  return {
    kind: "directory",
    name: name,
    async queryPermission() { return "granted"; },
    async requestPermission() { return "granted"; },
    async getDirectoryHandle(child) {
      const next = path.join(full, child);
      if (!fs.existsSync(next) || !fs.statSync(next).isDirectory()) {
        throw new Error("NotFoundError");
      }
      return directoryHandle(next, child);
    },
    async getFileHandle(child) {
      const next = path.join(full, child);
      if (!fs.existsSync(next) || !fs.statSync(next).isFile()) {
        throw new Error("NotFoundError");
      }
      return fileHandle(next, child);
    },
    async *values() {
      for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
        const next = path.join(full, entry.name);
        if (entry.isDirectory()) {
          yield directoryHandle(next, entry.name);
        } else {
          yield fileHandle(next, entry.name);
        }
      }
    }
  };
}

const { run } = await import(moduleUrl("tests/helpers/realm.mjs"));
for (const file of DATA_SCRIPTS) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "web", "public", "data", file), "utf8"), { filename: file });
}
const { WOW_FOLDER } = await import(moduleUrl("web/src/wow-folder.ts"));
const { useFolderScope, readWowFolder } = await import(moduleUrl("web/src/folder-data.ts"));
const { currentPriceScope } = await import(moduleUrl("web/src/ui/price-scope.ts"));
const page = await import(moduleUrl("web/src/ui/profession-page.ts"));
const rows = await import(moduleUrl("web/src/ui/profession-stage-rows.ts"));
const { skillRankAt, stepName } = await import(moduleUrl("web/src/profession-guide.ts"));
const { craftingItem } = await import(moduleUrl("web/src/crafting-plan.ts"));
const { professionOf } = await import(moduleUrl("web/src/state.ts"));
const { formatMoney } = await import(moduleUrl("web/src/prices.ts"));

WOW_FOLDER.loadHandle = async function fakeHandle() {
  return directoryHandle(wowFolder, path.basename(wowFolder));
};
useFolderScope({
  currentPriceScope: currentPriceScope,
  questieItemIds: function craftingItemIds() { return Object.keys(globalThis.FOREVER_CRAFTING_ITEMS).map(Number); },
  questieQuestIds: function noQuests() { return []; }
});
run("loadState()");
await readWowFolder(false);
const state = run("state");

const lines = [];
const problems = [];

function say(text) {
  lines.push(text);
}

function money(copper) {
  const rounded = Math.round(copper);
  if (rounded < 0) {
    return "-" + formatMoney(-rounded);
  }
  return formatMoney(rounded);
}

function itemName(itemId) {
  return craftingItem(itemId).name;
}

function report(context, text) {
  problems.push(context.plan + " | " + context.stage + " | " + text);
}

function masked(clause) {
  return clause.trim().replace(/\d+/g, "#");
}

function checkText(context, text) {
  if (typeof text !== "string" || text === "") {
    return;
  }
  if (/undefined|NaN|null|\[object/.test(text)) {
    report(context, "bad value: " + text);
  }
  const shapes = text.split(/\. |, (?=[A-Z0-9])/).filter(Boolean).map(masked);
  if (new Set(shapes).size !== shapes.length) {
    report(context, "repeated: " + text);
  }
}

function itemsText(items) {
  return items.map(function itemText(item) {
    let text = item.quantity + " " + itemName(item.itemId);
    if (item.detail) {
      text += " (" + item.detail + ")";
    }
    return text;
  }).join("; ");
}

function skipNoteText(note) {
  if (!note) {
    return "";
  }
  let text = " — Skip this pattern: " + note.text;
  if (note.copper !== null) {
    text += money(note.copper);
  }
  return text + note.after;
}

function lineText(line) {
  let text = "[ ] ";
  if (line.done) {
    text = "[x] ";
  }
  if (line.person) {
    text += line.labelStart + line.person + line.labelEnd;
  } else {
    text += line.label;
  }
  if (line.pattern) {
    text += " " + line.pattern.name + " " + line.pattern.where + skipNoteText(line.pattern.skipNote);
  }
  if (line.items.length) {
    text += " " + itemsText(line.items);
  }
  if (line.note) {
    text += " — " + line.note;
  }
  if (line.hasCost && line.hasPrice) {
    text += " = " + money(line.cost);
  } else if (line.hasCost) {
    text += " = no price";
  }
  return text;
}

function optionText(option) {
  let text = option.label + " " + money(option.cost);
  if (option.classes.indexOf("chosen") !== -1) {
    text += "*";
  }
  return text;
}

function sayTree(rowsOfTree, depth, context) {
  const keys = rowsOfTree.map(function keyOf(row) { return row.itemId + ":" + row.fixedSource; });
  for (let index = 0; index < keys.length; index += 1) {
    if (keys.indexOf(keys[index]) !== index) {
      report(context, "material tree lists " + itemName(rowsOfTree[index].itemId) + " twice");
    }
  }
  for (const row of rowsOfTree) {
    let text = "        " + "  ".repeat(depth) + row.count + " " + itemName(row.itemId) + " " + [row.status, row.fixedSource].filter(Boolean).join(" ");
    if (row.options.length) {
      text += " [" + row.options.map(optionText).join(" | ") + "]";
    }
    say(text);
    checkText(context, row.status);
    sayTree(row.children, depth + 1, context);
  }
}

function sayGroup(group, context) {
  let heading = "    " + group.number + ". " + [group.name, group.place].filter(Boolean).join(" ");
  if (group.subtitle) {
    heading += " — " + group.subtitle;
  }
  say(heading);
  const texts = group.lines.map(lineText);
  texts.forEach(function sayLine(text, index) {
    if (texts.indexOf(text) !== index) {
      report(context, "line twice: " + text);
    }
    say("       " + text);
    checkText(context, group.lines[index].note);
  });
  if (group.bags.length) {
    say("       bags: " + itemsText(group.bags));
  }
}

function stepLabel(row) {
  if (row.step.itemId === null) {
    return stepName(row.step.recipeId, null);
  }
  return itemName(row.step.itemId);
}

function sayStep(row, context) {
  for (const learn of row.learn) {
    say("    Learn " + [itemsText(learn.items), learn.names].filter(Boolean).join(" ") + " | " + learn.range + " " + learn.learnable + " = " + money(learn.cost));
    checkText(context, learn.learnable);
  }
  for (const prep of row.prep) {
    say("    prep " + prep.range + " " + prep.crafts + " " + itemName(prep.itemId) + " — " + prep.keep);
    checkText(context, prep.keep);
    sayTree(prep.materialTree, 0, context);
  }
  for (const first of row.firstCrafts) {
    say("    " + lineText(first));
  }
  let text = "    " + row.from + " → " + row.step.to + "  " + row.craftsText + " " + stepLabel(row) + "  cost " + money(row.step.cost);
  if (row.moneyBack) {
    text += " | " + row.moneyBack.label + " " + money(row.moneyBack.total) + " | net " + money(row.moneyBack.net);
    checkText(context, row.moneyBack.detail);
  }
  say(text);
  for (const note of [row.keep, row.uses, row.cooldown, row.craftsHint]) {
    if (note) {
      say("        note: " + note);
      checkText(context, note);
    }
  }
  sayTree(row.materialTree, 0, context);
}

function sayPlan(label, character, saved, skill) {
  const stages = rows.stageRows(saved, skill, character);
  const summary = rows.guideSummary(saved, stages);
  say("");
  say("=== " + label + ": " + summary.title + " — " + summary.made + " — total " + money(summary.total) + ", back " + money(summary.moneyBack) + ", needs sales " + money(summary.salesBack) + (summary.stuck ? " — " + summary.stuck : ""));
  for (const stage of stages) {
    const context = { plan: label + " " + saved.guide.profession, stage: stage.title };
    say("  --- " + stage.title + " | cost " + money(stage.cost) + " · back " + money(stage.moneyBack) + " · running " + money(stage.runningTotal) + (stage.training ? " | " + stage.training : ""));
    for (const requirement of stage.requirements) {
      say("    need: " + requirement.text + (requirement.met ? " (met)" : ""));
      checkText(context, requirement.text);
    }
    for (const group of stage.groups) {
      sayGroup(group, context);
    }
    for (const row of stage.steps) {
      sayStep(row, context);
    }
  }
}

let planCount = 0;
let slowest = { seconds: 0, label: "" };
for (const character of state.settings.characters) {
  const snapshot = state.snapshots[character.slug];
  if (!snapshot) {
    continue;
  }
  state.settings.selectedCharacterSlug = character.slug;
  for (const profession of snapshot.professions) {
    if (CRAFTING.indexOf(profession.name) === -1 || profession.skillPoints >= LAST_SKILL) {
      continue;
    }
    const skill = professionOf(snapshot, profession.name).skillPoints;
    const nextRank = skillRankAt(Math.max(1, skill)).to;
    const targets = [nextRank];
    if (nextRank !== LAST_SKILL) {
      targets.push(LAST_SKILL);
    }
    for (const target of targets) {
      for (const planPath of ["easy", "profit"]) {
        page.chooseProfession(profession.name);
        page.guideForm.to = target;
        const started = performance.now();
        page.makeGuide(planPath);
        const seconds = (performance.now() - started) / 1000;
        const label = character.displayName + " " + planPath + " to " + target;
        if (seconds > slowest.seconds) {
          slowest = { seconds: seconds, label: label + " " + profession.name };
        }
        sayPlan(label, character, page.savedGuide(character, profession.name, planPath), skill);
        planCount += 1;
      }
    }
  }
}

fs.writeFileSync(outputFile, lines.join("\n"));
console.log("Reviewed " + planCount + " plans, slowest " + slowest.seconds.toFixed(2) + " s (" + slowest.label + "). Page text: " + outputFile);
const unique = [...new Set(problems)];
console.log(unique.length + " problems");
for (const problem of unique) {
  console.log(problem);
}
if (unique.length > 0) {
  process.exitCode = 1;
}
