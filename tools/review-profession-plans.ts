import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import type { Character, SavedGuide } from "../web/src/types.ts";
import type { ChecklistGroup, ChecklistItem, ChecklistLine, SkipNote } from "../web/src/ui/profession-checklist.ts";
import type { MaterialTreeRow, SourceOption, StepRow } from "../web/src/ui/profession-step-rows.ts";

interface ReviewContext {
  plan: string;
  stage: string;
}

const ROOT = path.join(import.meta.dirname, "..");
const DATA_SCRIPTS = ["zones.js", "npc-zones.js", "recipes.js", "crafting-items.js", "stack-sizes.js", "training-costs.js", "vendor-stock.js", "recipe-levels.js", "tools.js", "craft-products.js"];
const CRAFTING = ["Alchemy", "Blacksmithing", "Enchanting", "Engineering", "Leatherworking", "Tailoring", "Cooking", "First Aid"];
const LAST_SKILL = 300;
const PLAN_PATHS = ["easy", "profit"] as const;

const wowFolder = process.argv[2];
const outputFile = process.argv[3] || path.join(os.tmpdir(), "upgradinator-plan-review.txt");
if (!wowFolder) {
  console.error("Usage: node tools/review-profession-plans.ts \"<WoW folder>\" [output file]");
  process.exit(1);
}

function fileHandle(full: string, name: string): unknown {
  return {
    kind: "file",
    name: name,
    async getFile() {
      const stat = fs.statSync(full);
      return { name: name, lastModified: stat.mtimeMs, async text() { return fs.readFileSync(full, "utf8"); } };
    }
  };
}

function directoryHandle(full: string, name: string): unknown {
  return {
    kind: "directory",
    name: name,
    async queryPermission() { return "granted"; },
    async requestPermission() { return "granted"; },
    async getDirectoryHandle(child: string) {
      const next = path.join(full, child);
      if (!fs.existsSync(next) || !fs.statSync(next).isDirectory()) {
        throw new Error("NotFoundError");
      }
      return directoryHandle(next, child);
    },
    async getFileHandle(child: string) {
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

await import("../tests/helpers/globals.ts");
for (const file of DATA_SCRIPTS) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "web", "public", "data", file), "utf8"), { filename: file });
}
const { WOW_FOLDER } = await import("../web/src/wow-folder.ts");
const { useFolderScope, readWowFolder } = await import("../web/src/folder-data.ts");
const { currentPriceScope } = await import("../web/src/ui/price-scope.ts");
const page = await import("../web/src/ui/profession-page.ts");
const rows = await import("../web/src/ui/profession-stage-rows.ts");
const { skillRankAt, stepName } = await import("../web/src/profession-recipes.ts");
const { craftingAndPatternItemIds, craftingItem } = await import("../web/src/crafting-plan.ts");
const { loadState, state } = await import("../web/src/state.ts");
const { formatMoney } = await import("../web/src/prices.ts");

WOW_FOLDER.loadHandle = async function fakeHandle() {
  return directoryHandle(wowFolder, path.basename(wowFolder)) as FileSystemDirectoryHandle;
};
useFolderScope({
  currentPriceScope: currentPriceScope,
  questieItemIds: craftingAndPatternItemIds,
  questieQuestIds: function noQuests() { return []; }
});
loadState();
await readWowFolder(false);

const lines: string[] = [];
const problems: string[] = [];

function say(text: string): void {
  lines.push(text);
}

function money(copper: number): string {
  const rounded = Math.round(copper);
  if (rounded < 0) {
    return "-" + formatMoney(-rounded);
  }
  return formatMoney(rounded);
}

function itemName(itemId: number): string {
  return craftingItem(itemId).name;
}

function report(context: ReviewContext, text: string): void {
  problems.push(context.plan + " | " + context.stage + " | " + text);
}

function masked(clause: string): string {
  return clause.trim().replace(/\d+/g, "#");
}

function checkText(context: ReviewContext, text: string): void {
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

function itemsText(items: ChecklistItem[]): string {
  return items.map(function itemText(item) {
    let text = item.quantity + " " + itemName(item.itemId);
    if (item.detail) {
      text += " (" + item.detail + ")";
    }
    return text;
  }).join("; ");
}

function skipNoteText(note: SkipNote | null): string {
  if (!note) {
    return "";
  }
  let text = " — Skip this pattern: " + note.text;
  if (note.copper !== null) {
    text += money(note.copper);
  }
  return text + note.after;
}

function lineText(line: ChecklistLine): string {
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

function optionText(option: SourceOption): string {
  let text = option.label + " " + money(option.cost);
  if (option.classes.indexOf("chosen") !== -1) {
    text += "*";
  }
  return text;
}

function sayTree(rowsOfTree: MaterialTreeRow[], depth: number, context: ReviewContext): void {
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

function sayGroup(group: ChecklistGroup, context: ReviewContext): void {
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

function stepLabel(row: StepRow): string {
  if (row.step.itemId === null) {
    return stepName(row.step.recipeId, null);
  }
  return itemName(row.step.itemId);
}

function sayStep(row: StepRow, context: ReviewContext): void {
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
    say("    " + lineText(first.line));
    sayTree(first.materialTree, 0, context);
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

function optionalText(prefix: string, text: string): string {
  if (text) {
    return prefix + text;
  }
  return "";
}

function sayPlan(label: string, character: Character, saved: SavedGuide, skill: number): void {
  const stages = rows.stageRows(saved, skill, character);
  const summary = rows.guideSummary(saved, stages);
  say("");
  say("=== " + label + ": " + summary.title + " — " + summary.made + " — total " + money(summary.total) + ", back " + money(summary.moneyBack) + ", needs sales " + money(summary.salesBack) + optionalText(" — ", summary.stuck));
  for (const stage of stages) {
    const context = { plan: label + " " + saved.guide.profession, stage: stage.title };
    say("  --- " + stage.title + " | cost " + money(stage.cost) + " · back " + money(stage.moneyBack) + " · running " + money(stage.runningTotal) + optionalText(" | ", stage.training));
    for (const requirement of stage.requirements) {
      let text = "    need: " + requirement.text;
      if (requirement.met) {
        text += " (met)";
      }
      say(text);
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
    const skill = profession.skillPoints || 0;
    if (CRAFTING.indexOf(profession.name) === -1 || skill >= LAST_SKILL) {
      continue;
    }
    const nextRank = skillRankAt(Math.max(1, skill)).to;
    const targets = [nextRank];
    if (nextRank !== LAST_SKILL) {
      targets.push(LAST_SKILL);
    }
    for (const target of targets) {
      for (const planPath of PLAN_PATHS) {
        page.chooseProfession(profession.name);
        page.guideForm.to = target;
        const started = performance.now();
        page.makeGuide(planPath);
        const seconds = (performance.now() - started) / 1000;
        const label = character.displayName + " " + planPath + " to " + target;
        if (seconds > slowest.seconds) {
          slowest = { seconds: seconds, label: label + " " + profession.name };
        }
        const saved = page.savedGuide(character, profession.name, planPath);
        if (saved === null) {
          problems.push(label + " " + profession.name + " | no plan was made");
          continue;
        }
        sayPlan(label, character, saved, skill);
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
