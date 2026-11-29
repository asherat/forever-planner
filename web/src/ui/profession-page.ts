import { reactive } from "vue";
import "../legacy.ts";
import { COMPARED_SKILLS, SKILL_RANKS, WORKING_OVERTIME_RANKS, buildGuide, levelingCosts, recipeColor, recipeLevels, skillRankAt, stepName, toolCategory, toolCategoryOfItem, workingOvertimeBonus } from "../profession-guide.ts";
import type { CraftCheck, Guide, GuideLesson, GuideStep, RecipeLevels, SkillRank } from "../profession-guide.ts";
import { INVENTORY_PLACES, craftingItem, includedInventoryCharacters } from "../crafting-plan.ts";
import type { CrafterLookup, PlanNode, Recipe, ShoppingLine, TakingLine } from "../crafting-plan.ts";
import { isCraftedInThisPlan, madeAboveCount, materialOptions, planStages, prepMaterials, recipeById, skippedRecipesOf, stepMaterials, summedAltCrafts, toggledPrepTicks } from "../profession-plan.ts";
import type { AltCraft, Cooldowns, CraftCount, CrafterContext, CharacterTally, CountedItem, KeptFor, MaterialNode, MaterialOption, PlannedStage, PlannedStep, PrepPart, StepPart } from "../profession-plan.ts";
import { placesText, takingPlaces } from "./inventory-text.ts";
import { readWowFolder } from "../folder-data.ts";
import { knowsRecipe, professionOf, saveSettings, selectedCharacter, setStatus, snapshotOf, state } from "../state.ts";
import type { Character, MaterialSource, PrepTick, SavedGuide } from "../types.ts";
import { recipeSource, trainerSource } from "./recipe-sources.ts";
import { qualityClass } from "../prices.ts";
import { shortDateTime } from "../dates.ts";
import type { Tooltip, TooltipLine } from "./upgrade-card.ts";
import type { RecipeSourceView } from "./recipe-sources.ts";
import type { ExportLine } from "./shopping-export.ts";

export const PROFESSIONS = ["Alchemy", "Blacksmithing", "Cooking", "Enchanting", "Engineering", "First Aid", "Leatherworking", "Tailoring"];
export const MAX_SKILL = 300;
const SECONDARY_PROFESSIONS = ["Cooking", "First Aid", "Fishing"];
const PRIMARY_PROFESSION_LIMIT = 2;

export const guideForm = reactive({ profession: "", from: 1, to: MAX_SKILL, usesCooldowns: false, workingOvertimeRank: 0 });

export function characterSkill(character: Character | null, profession: string): number | null {
  const entry = professionOf(snapshotOf(character), profession);
  if (entry === null || entry.skillPoints === undefined) {
    return null;
  }
  return entry.skillPoints;
}

export function knownRecipeIds(character: Character | null, profession: string): number[] {
  const entry = professionOf(snapshotOf(character), profession);
  if (entry === null) {
    return [];
  }
  return entry.recipeIds || [];
}

export function characterProfessions(character: Character | null): string[] {
  const snapshot = snapshotOf(character);
  if (snapshot === null) {
    return [];
  }
  return snapshot.professions.map(function nameOf(entry) {
    return entry.name;
  }).filter(function isSupported(name) {
    return PROFESSIONS.indexOf(name) !== -1;
  });
}

export function savedGuide(character: Character | null, profession: string): SavedGuide | null {
  if (character === null || !character.professionGuides) {
    return null;
  }
  return character.professionGuides[profession] || null;
}

function savedWorkingOvertimeRank(character: Character | null): number {
  if (character === null) {
    return 0;
  }
  return character.workingOvertimeRank || 0;
}

export interface WorkingOvertimeChoice {
  rank: number;
  label: string;
}

export const WORKING_OVERTIME_CHOICES: WorkingOvertimeChoice[] = WORKING_OVERTIME_RANKS.map(function choiceOf(rank) {
  if (rank === 0) {
    return { rank: rank, label: "None" };
  }
  return { rank: rank, label: "Rank " + rank + " (+" + Math.round(workingOvertimeBonus(rank) * 100) + "%)" };
});

function targetSkill(saved: SavedGuide | null, from: number): number {
  if (saved !== null && saved.guide.to > from) {
    return saved.guide.to;
  }
  return MAX_SKILL;
}

export function chooseProfession(profession: string): void {
  guideForm.profession = profession;
  const skill = characterSkill(selectedCharacter(), profession);
  guideForm.from = Math.max(1, skill || 1);
  guideForm.to = targetSkill(savedGuide(selectedCharacter(), profession), guideForm.from);
  guideForm.workingOvertimeRank = savedWorkingOvertimeRank(selectedCharacter());
}

function boughtKey(rank: SkillRank, itemId: number): string {
  return rank.name + ":" + itemId;
}

function stageKeysOfBoughtItems(saved: SavedGuide, boughtItemIds: number[]): string[] {
  const keys: string[] = [];
  for (const step of saved.guide.steps) {
    for (const reagent of step.reagents) {
      const key = boughtKey(skillRankAt(step.from), reagent[0]);
      if (boughtItemIds.indexOf(reagent[0]) !== -1 && keys.indexOf(key) === -1) {
        keys.push(key);
      }
    }
  }
  return keys;
}

function moveBoughtItemsToStages(): void {
  let hasMoved = false;
  for (const character of state.settings.characters) {
    for (const saved of Object.values(character.professionGuides || {})) {
      if (saved.boughtItemIds !== undefined) {
        saved.boughtMaterials = stageKeysOfBoughtItems(saved, saved.boughtItemIds);
        delete saved.boughtItemIds;
        hasMoved = true;
      }
    }
  }
  if (hasMoved) {
    saveSettings();
  }
}

function reportFolderError(error: Error): void {
  setStatus("Could not read your WoW folder: " + error.message, "error");
}

export function chooseCharacter(slug: string): void {
  state.settings.selectedCharacterSlug = slug;
  saveSettings();
  chooseProfession(professionChoices(selectedCharacter())[0].name);
  readWowFolder(false).catch(reportFolderError);
}

export function startGuidePage(): void {
  moveBoughtItemsToStages();
  chooseProfession(professionChoices(selectedCharacter())[0].name);
}

export function refreshGuideForm(): void {
  const choices = professionChoices(selectedCharacter());
  let profession = choices[0].name;
  for (const choice of choices) {
    if (choice.name === guideForm.profession) {
      profession = choice.name;
    }
  }
  chooseProfession(profession);
}

function ownedToolCategories(): number[] {
  const categories: number[] = [];
  for (const character of includedInventoryCharacters()) {
    for (const place of INVENTORY_PLACES) {
      for (const itemId of Object.keys(character[place])) {
        const categoryId = toolCategoryOfItem(Number(itemId));
        if (categoryId !== undefined && categories.indexOf(categoryId) === -1) {
          categories.push(categoryId);
        }
      }
    }
  }
  return categories;
}

interface GuideRequest {
  profession: string;
  from: number;
  to: number;
  usesCooldowns: boolean;
  workingOvertimeRank: number;
  skippedRecipeIds: number[];
}

function saveNewGuide(character: Character, request: GuideRequest): void {
  const guide = buildGuide(request.profession, request.from, request.to, { knownRecipeIds: knownRecipeIds(character, request.profession), canCraft: canCraftFor(character, request.profession), ownedTools: ownedToolCategories(), usesCooldowns: request.usesCooldowns, workingOvertimeRank: request.workingOvertimeRank, skippedRecipeIds: request.skippedRecipeIds });
  if (!character.professionGuides) {
    character.professionGuides = {};
  }
  const previous = character.professionGuides[request.profession];
  character.professionGuides[request.profession] = { createdAt: Date.now(), guide: guide, doneSteps: [], boughtMaterials: [], materialChoices: (previous && previous.materialChoices) || {} };
  saveSettings();
}

export function makeGuide(): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  const from = Math.max(1, Math.min(MAX_SKILL - 1, Math.floor(guideForm.from)));
  const to = Math.max(from + 1, Math.min(MAX_SKILL, Math.floor(guideForm.to)));
  character.workingOvertimeRank = guideForm.workingOvertimeRank;
  saveNewGuide(character, { profession: guideForm.profession, from: from, to: to, usesCooldowns: guideForm.usesCooldowns, workingOvertimeRank: guideForm.workingOvertimeRank, skippedRecipeIds: skippedRecipesOf(savedGuide(character, guideForm.profession)) });
}

function remakeWithSkipped(saved: SavedGuide, skippedRecipeIds: number[]): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  const guide = saved.guide;
  saveNewGuide(character, { profession: guide.profession, from: guide.from, to: guide.to, usesCooldowns: Boolean(guide.usesCooldowns), workingOvertimeRank: guide.workingOvertimeRank || 0, skippedRecipeIds: skippedRecipeIds });
}

export function skipPattern(saved: SavedGuide, recipeId: number): void {
  remakeWithSkipped(saved, skippedRecipesOf(saved).concat([recipeId]));
}

export function unskipPattern(saved: SavedGuide, recipeId: number): void {
  remakeWithSkipped(saved, skippedRecipesOf(saved).filter(function isOther(skippedId) {
    return skippedId !== recipeId;
  }));
}

export interface SkippedPatternRow {
  recipeId: number;
  name: string;
  separator: string;
}

function listSeparator(position: number): string {
  if (position === 0) {
    return "";
  }
  return " · ";
}

export function skippedPatternRows(saved: SavedGuide): SkippedPatternRow[] {
  return skippedRecipesOf(saved).map(function rowOf(recipeId, position) {
    const recipe = recipeById(saved.guide.profession, recipeId);
    let itemId: number | null = null;
    if (recipe !== null) {
      itemId = recipe.itemId;
    }
    return { recipeId: recipeId, name: stepName(recipeId, itemId), separator: listSeparator(position) };
  });
}

export function discardGuide(profession: string): void {
  const character = selectedCharacter();
  if (character === null || !character.professionGuides) {
    return;
  }
  delete character.professionGuides[profession];
  saveSettings();
}

function toggled<Value>(list: Value[], value: Value): Value[] {
  if (list.indexOf(value) === -1) {
    return list.concat([value]);
  }
  return list.filter(function isOther(entry) {
    return entry !== value;
  });
}

export function toggleSteps(saved: SavedGuide, indexes: number[]): void {
  function isTicked(index: number): boolean {
    return saved.doneSteps.indexOf(index) !== -1;
  }
  function isNotOneOfThem(index: number): boolean {
    return indexes.indexOf(index) === -1;
  }
  const others = saved.doneSteps.filter(isNotOneOfThem);
  if (indexes.every(isTicked)) {
    saved.doneSteps = others;
  } else {
    saved.doneSteps = others.concat(indexes);
  }
  saveSettings();
}

export function toggleBought(saved: SavedGuide, key: string): void {
  saved.boughtMaterials = toggled(saved.boughtMaterials, key);
  saveSettings();
}

export interface ProfessionChoice {
  name: string;
  label: string;
}

function isSecondary(name: string): boolean {
  return SECONDARY_PROFESSIONS.indexOf(name) !== -1;
}

function primaryCount(character: Character | null): number {
  const snapshot = snapshotOf(character);
  if (snapshot === null) {
    return 0;
  }
  return snapshot.professions.filter(function isPrimary(entry) {
    return !isSecondary(entry.name);
  }).length;
}

function plainChoice(name: string): ProfessionChoice {
  return { name: name, label: name };
}

export function professionChoices(character: Character | null): ProfessionChoice[] {
  const own = characterProfessions(character);
  const others = PROFESSIONS.filter(function isNotOwn(name) {
    return own.indexOf(name) === -1;
  });
  if (primaryCount(character) >= PRIMARY_PROFESSION_LIMIT) {
    return own.concat(others.filter(isSecondary)).map(plainChoice);
  }
  return own.map(function ownOption(name) {
    return { name: name, label: name + " (yours)" };
  }).concat(others.map(plainChoice));
}

export interface ComparisonCell {
  key: number;
  copper: number;
  hasCost: boolean;
}

export interface ComparisonRow {
  key: string;
  name: string;
  cells: ComparisonCell[];
}

export const comparison = reactive({ characterSlug: "", rows: [] as ComparisonRow[] });

export const COMPARED_RANGES = COMPARED_SKILLS.map(function rangeOf(skill) {
  return "1 → " + skill;
});

function comparisonRow(character: Character | null, profession: string): ComparisonRow {
  const costs = levelingCosts(profession, canCraftFor(character, profession), guideForm.usesCooldowns, guideForm.workingOvertimeRank);
  return {
    key: profession,
    name: profession,
    cells: costs.map(function cellOf(cost, index) {
      return { key: COMPARED_SKILLS[index], copper: cost || 0, hasCost: cost !== null };
    })
  };
}

function fullCost(row: ComparisonRow): number {
  const last = row.cells[row.cells.length - 1];
  if (!last.hasCost) {
    return Infinity;
  }
  return last.copper;
}

function compareRowsByCost(first: ComparisonRow, second: ComparisonRow): number {
  return fullCost(first) - fullCost(second);
}

function primaryChoices(character: Character | null): ProfessionChoice[] {
  return professionChoices(character).filter(function isPrimary(choice) {
    return !isSecondary(choice.name);
  });
}

export function hasProfessionsToCompare(character: Character | null): boolean {
  return primaryChoices(character).length > 1;
}

export function compareProfessions(): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  comparison.rows = primaryChoices(character).map(function rowOf(choice) {
    return comparisonRow(character, choice.name);
  }).sort(compareRowsByCost);
  comparison.characterSlug = character.slug;
}

export function comparisonRows(character: Character | null): ComparisonRow[] {
  if (character === null || comparison.characterSlug !== character.slug) {
    return [];
  }
  return comparison.rows;
}

export function skillLine(profession: string, skill: number | null): string {
  if (skill === null) {
    return "";
  }
  return "Battle.net says " + profession + " " + skill + ". Steps up to it are ticked for you.";
}

export interface SkillBar {
  background: string;
  title: string;
}

export interface PrepRow {
  key: string;
  itemId: number;
  range: string;
  crafts: string;
  bar: SkillBar;
  reagents: string;
  keep: string;
  materialTree: MaterialTreeRow[];
  done: boolean;
  tick: PrepTick;
}

interface ColorRun {
  color: string;
  from: number;
  to: number;
}

function colorRuns(levels: RecipeLevels | null, from: number, to: number, fallbackColor: string): ColorRun[] {
  if (levels === null) {
    return [{ color: fallbackColor, from: from, to: to }];
  }
  const runs: ColorRun[] = [];
  for (let skill = from; skill < to; skill += 1) {
    const color = recipeColor(levels, skill);
    const last = runs[runs.length - 1];
    if (last !== undefined && last.color === color) {
      last.to = skill + 1;
    } else {
      runs.push({ color: color, from: skill, to: skill + 1 });
    }
  }
  if (runs.length === 0) {
    runs.push({ color: fallbackColor, from: from, to: to });
  }
  return runs;
}

const BAR_BLEND_PERCENT = 3;

function skillBar(levels: RecipeLevels | null, from: number, to: number, fallbackColor: string): SkillBar {
  const runs = colorRuns(levels, from, to, fallbackColor);
  const total = Math.max(1, to - from);
  const stops: string[] = [];
  const titles: string[] = [];
  runs.forEach(function addRun(run, index) {
    const start = ((run.from - from) / total) * 100;
    const end = ((run.to - from) / total) * 100;
    let blend = 0;
    if (index > 0) {
      blend = BAR_BLEND_PERCENT;
    }
    stops.push("var(--bar-" + run.color + ") " + Math.min(end, start + blend).toFixed(1) + "%");
    stops.push("var(--bar-" + run.color + ") " + end.toFixed(1) + "%");
    titles.push(run.color + " " + run.from + "–" + run.to);
  });
  return { background: "linear-gradient(90deg, " + stops.join(", ") + ")", title: titles.join(", ") };
}

export interface StepRow {
  key: string;
  index: number;
  indexes: number[];
  step: GuideStep;
  from: number;
  prep: PrepRow[];
  bar: SkillBar;
  done: boolean;
  craftFirst: string;
  keep: string;
  uses: string;
  cooldown: string;
  recipe: Tooltip;
  tools: string;
  materialTree: MaterialTreeRow[];
}

export interface SourceOption {
  key: string;
  source: MaterialSource;
  label: string;
  cost: number;
  classes: string;
}

export interface MaterialTreeRow {
  key: string;
  itemId: number;
  count: string;
  status: string;
  fixedSource: string;
  options: SourceOption[];
  owners: Tooltip;
  children: MaterialTreeRow[];
  hasChildren: boolean;
}

const SOURCE_LABELS: Record<MaterialSource, string> = { vendor: "Vendor", ah: "AH", craft: "Craft" };

function optionLabel(option: MaterialOption): string {
  if (option.crafter === null) {
    return SOURCE_LABELS[option.source];
  }
  return "Craft · " + option.crafter;
}

function sourceOption(option: MaterialOption): SourceOption {
  let classes = "material-source";
  if (option.chosen) {
    classes += " material-source-chosen";
  }
  if (option.recommended) {
    classes += " material-source-recommended";
  }
  return { key: option.source, source: option.source, label: optionLabel(option), cost: option.cost, classes: classes };
}

function ownersTooltip(itemId: number): Tooltip {
  const lines: TooltipLine[] = [];
  for (const owner of includedInventoryCharacters()) {
    const counts: Record<string, number> = {};
    for (const place of INVENTORY_PLACES) {
      const count = owner[place][itemId];
      if (count) {
        counts[place] = count;
      }
    }
    if (Object.keys(counts).length > 0) {
      lines.push({ className: "owner-line owner-" + owner.classKey.toLowerCase(), text: owner.name + ": " + placesText(counts) });
    }
  }
  if (lines.length === 0) {
    lines.push({ className: "muted", text: "None of your characters has any." });
  }
  return { title: craftingItem(itemId).name, titleClass: "", subtitle: "Owned by your characters", lines: lines };
}

function materialStatus(owned: number, needed: number): string {
  if (owned >= needed) {
    return "material-row material-complete";
  }
  if (owned > 0) {
    return "material-row material-partial";
  }
  return "material-row material-none";
}

function fixedSourceText(node: PlanNode, options: SourceOption[], profession: string): string {
  if (node.quantity - node.ownUsed <= 0) {
    return "Owned";
  }
  if (isCraftedInThisPlan(node, profession)) {
    return "You craft it";
  }
  if (options.length > 0) {
    return "";
  }
  return "No price";
}

function madeAboveRow(node: PlanNode, key: string): MaterialTreeRow {
  const made = madeAboveCount(node);
  const have = node.ownUsed + node.craftCount;
  let fixedSource = "Made in the step above";
  if (have > made) {
    fixedSource = made + " made in the step above";
  }
  return {
    key: key,
    itemId: node.itemId,
    count: have + " / " + node.quantity + " ×",
    status: materialStatus(have, node.quantity),
    fixedSource: fixedSource,
    options: [],
    owners: ownersTooltip(node.itemId),
    children: [],
    hasChildren: false
  };
}

function materialTreeRow(material: MaterialNode, context: CrafterContext, profession: string, key: string): MaterialTreeRow {
  const node = material.node;
  if (material.madeAbove) {
    return madeAboveRow(node, key);
  }
  const options = materialOptions(node, context, profession).map(sourceOption);
  const children = material.children.map(function childRow(child, index) {
    return materialTreeRow(child, context, profession, key + "." + index);
  });
  return {
    key: key,
    itemId: node.itemId,
    count: node.ownUsed + " / " + node.quantity + " ×",
    status: materialStatus(node.ownUsed, node.quantity),
    fixedSource: fixedSourceText(node, options, profession),
    options: options,
    owners: ownersTooltip(node.itemId),
    children: children,
    hasChildren: children.length > 0
  };
}

function materialTreeRows(materials: MaterialNode[], context: CrafterContext, profession: string, keyPrefix: string): MaterialTreeRow[] {
  return materials.map(function rowOf(material) {
    return materialTreeRow(material, context, profession, keyPrefix + material.group);
  });
}

export function chooseMaterialSource(itemId: number, source: MaterialSource): void {
  const saved = savedGuide(selectedCharacter(), guideForm.profession);
  if (saved === null) {
    return;
  }
  if (!saved.materialChoices) {
    saved.materialChoices = {};
  }
  saved.materialChoices[itemId] = source;
  saveSettings();
}

function toolsText(profession: string, step: GuideStep): string {
  const recipe = recipeById(profession, step.recipeId);
  if (recipe === null || !recipe.tools) {
    return "";
  }
  return "Needs: " + recipe.tools.map(function nameOf(categoryId) {
    return toolCategory(categoryId).name;
  }).join(", ");
}

const COOLDOWN_UNITS: [number, string][] = [[86400, "day"], [3600, "hour"], [60, "minute"]];

function durationText(seconds: number): string {
  for (const unit of COOLDOWN_UNITS) {
    if (seconds >= unit[0]) {
      const amount = Math.round(seconds / unit[0]);
      if (amount === 1) {
        return "1 " + unit[1];
      }
      return amount + " " + unit[1] + "s";
    }
  }
  return seconds + " seconds";
}

function cooldownText(cooldowns: Cooldowns): string {
  if (cooldowns.crafts === 0) {
    return "";
  }
  return "Cooldowns: " + cooldowns.crafts + " crafts here have one, about " + durationText(cooldowns.waiting - cooldowns.longest) + " of waiting in all";
}

function recipeTooltip(profession: string, step: GuideStep): Tooltip {
  const recipe = recipeById(profession, step.recipeId);
  let makes = 1;
  if (recipe !== null) {
    makes = recipe.quantity;
  }
  let subtitle = "One craft makes " + makes + " and takes:";
  let titleClass = "";
  if (step.itemId === null) {
    subtitle = "One enchant takes:";
  } else {
    titleClass = qualityClass(craftingItem(step.itemId).quality);
  }
  return {
    title: stepName(step.recipeId, step.itemId),
    titleClass: titleClass,
    subtitle: subtitle,
    lines: step.reagents.map(function lineOf(reagent) {
      return { className: "", text: reagent[1] + "× " + craftingItem(reagent[0]).name };
    })
  };
}

export function togglePrep(saved: SavedGuide, tick: PrepTick): void {
  saved.donePrep = toggledPrepTicks(saved.donePrep || [], tick);
  saveSettings();
}

function craftsItself(character: Character | null, profession: string, recipe: Recipe): boolean {
  return recipe.profession === profession || professionOf(snapshotOf(character), recipe.profession) !== null;
}

function otherCrafter(character: Character | null, recipe: Recipe): Character | null {
  const snapshot = snapshotOf(character);
  if (character === null || snapshot === null) {
    return null;
  }
  for (const other of state.settings.characters) {
    const otherSnapshot = snapshotOf(other);
    if (other.slug !== character.slug && otherSnapshot !== null && otherSnapshot.ruleset === snapshot.ruleset && otherSnapshot.faction === snapshot.faction && knowsRecipe(otherSnapshot, recipe.profession, recipe.id)) {
      return other;
    }
  }
  return null;
}

function crafterElsewhere(character: Character | null, profession: string, recipe: Recipe): Character | null {
  if (craftsItself(character, profession, recipe)) {
    return null;
  }
  return otherCrafter(character, recipe);
}

function craftersFor(character: Character | null, profession: string): CrafterLookup {
  return function crafterOf(recipe: Recipe): string | null {
    const crafter = crafterElsewhere(character, profession, recipe);
    if (crafter === null) {
      return null;
    }
    return crafter.displayName;
  };
}

function canCraftFor(character: Character | null, profession: string): CraftCheck {
  return function canCraft(recipe: Recipe): boolean {
    return craftsItself(character, profession, recipe) || otherCrafter(character, recipe) !== null;
  };
}

function crafterContext(character: Character | null, profession: string, skill: number | null): CrafterContext {
  return { name: nameOf(character), skill: skill, knownRecipeIds: knownRecipeIds(character, profession), canCraft: canCraftFor(character, profession), crafterElsewhere: craftersFor(character, profession) };
}

function countsText(counts: CraftCount[]): string {
  return counts.map(function countText(entry) {
    return entry.count + "× " + craftingItem(entry.itemId).name;
  }).join(", ");
}

function prepRow(part: PrepPart, planned: PlannedStep, context: CrafterContext, profession: string): PrepRow {
  const levels = recipeLevels(part.recipe.id) as RecipeLevels;
  return {
    key: "prep:" + part.itemId + ":" + part.ticked,
    itemId: part.itemId,
    range: part.from + " → " + part.to,
    crafts: part.count + "×",
    bar: skillBar(levels, part.from, part.to, recipeColor(levels, part.from)),
    reagents: part.recipe.reagents.map(function reagentLine(reagent) {
      return reagent[1] * part.count + "× " + craftingItem(reagent[0]).name;
    }).join(", "),
    keep: "Keep them for the " + stepName(planned.step.recipeId, planned.step.itemId),
    materialTree: materialTreeRows(prepMaterials(planned, part.itemId), context, profession, "prep:" + part.itemId + ":"),
    done: part.ticked,
    tick: part.tick
  };
}

function stepRange(step: GuideStep): string {
  return step.from + " → " + step.to;
}

function keptText(part: StepPart): string {
  if (part.kept.length === 0) {
    return "";
  }
  return "Keep " + part.kept.map(function noteOf(entry: KeptFor) {
    return entry.count + " for " + stepName(entry.step.recipeId, entry.step.itemId) + " (" + stepRange(entry.step) + ")";
  }).join(", ");
}

function usedText(part: StepPart): string {
  if (part.used.length === 0) {
    return "";
  }
  return "Uses " + countsText(part.used) + " you made earlier";
}

function partCooldownText(part: StepPart): string {
  return cooldownText(part.cooldowns);
}

function firstCraftText(firstCrafts: CraftCount[]): string {
  if (firstCrafts.length === 0) {
    return "";
  }
  return "First craft " + countsText(firstCrafts);
}

function joinedNotes(first: string, second: string): string {
  if (first === "" || second === "") {
    return first + second;
  }
  return first + ". " + second;
}

function joinedPartNotes(parts: StepPart[], textOf: (part: StepPart) => string): string {
  return parts.map(textOf).reduce(joinedNotes);
}

function stepRow(planned: PlannedStep, context: CrafterContext, profession: string): StepRow {
  const step = planned.step;
  return {
    key: planned.index + ":" + step.recipeId,
    index: planned.index,
    indexes: planned.indexes,
    step: step,
    from: planned.from,
    prep: planned.prep.map(function rowOf(part) {
      return prepRow(part, planned, context, profession);
    }),
    bar: skillBar(recipeLevels(step.recipeId), planned.from, step.to, step.color),
    done: planned.done,
    craftFirst: firstCraftText(planned.firstCrafts),
    keep: joinedPartNotes(planned.parts, keptText),
    uses: joinedPartNotes(planned.parts, usedText),
    cooldown: joinedPartNotes(planned.parts, partCooldownText),
    recipe: recipeTooltip(profession, step),
    tools: toolsText(profession, step),
    materialTree: materialTreeRows(stepMaterials(planned), context, profession, "step:")
  };
}

export interface LessonRow {
  key: number;
  name: string;
  where: string;
  cost: number;
  hasCost: boolean;
  source: RecipeSourceView;
}

function lessonRow(profession: string, lesson: GuideLesson): LessonRow {
  const recipe = recipeById(profession, lesson.recipeId);
  let source: RecipeSourceView = { text: "", lines: [] };
  if (recipe !== null) {
    source = recipeSource(recipe, false);
  }
  return { key: lesson.recipeId, name: stepName(lesson.recipeId, lesson.itemId), where: "from skill " + lesson.learnAt, cost: lesson.cost, hasCost: lesson.cost > 0, source: source };
}

function trainerLessonsText(lessons: GuideLesson[]): string {
  return lessons.map(function nameAndSkill(lesson) {
    return stepName(lesson.recipeId, lesson.itemId) + " (" + lesson.learnAt + ")";
  }).join(", ");
}

export interface MaterialRow {
  key: string;
  itemId: number;
  inputId: string;
  count: number;
  quantity: string;
  cost: number;
  hasPrice: boolean;
  fromVendor: boolean;
  bought: boolean;
  buyer: string;
}

function buyerSuffix(buyer: string): string {
  if (buyer === "") {
    return "";
  }
  return ":" + buyer;
}

function materialRow(saved: SavedGuide, rank: SkillRank, line: ShoppingLine): MaterialRow {
  const key = boughtKey(rank, line.itemId) + buyerSuffix(line.buyer);
  return { key: key, itemId: line.itemId, inputId: "material-" + rank.name + "-" + line.itemId + buyerSuffix(line.buyer).replace(/\W/g, "-"), count: line.quantity, quantity: line.quantity + "×", cost: line.cost, hasPrice: line.offer !== null, fromVendor: line.offer !== null && line.offer.where === "vendor", bought: saved.boughtMaterials.indexOf(key) !== -1, buyer: line.buyer };
}

export interface BuyGroup<Row> {
  key: string;
  label: string;
  rows: Row[];
}

function isVendorBuy(row: { fromVendor: boolean }): boolean {
  return row.fromVendor;
}

function isAuctionBuy(row: { fromVendor: boolean }): boolean {
  return !row.fromVendor;
}

function hasRows(group: BuyGroup<unknown>): boolean {
  return group.rows.length > 0;
}

export function buyGroups<Row extends { fromVendor: boolean }>(rows: Row[]): BuyGroup<Row>[] {
  return [
    { key: "auction", label: "On the auction house", rows: rows.filter(isAuctionBuy) },
    { key: "vendor", label: "From a vendor", rows: rows.filter(isVendorBuy) }
  ].filter(hasRows);
}

export interface TakingRow {
  key: string;
  itemId: number;
  character: string;
  recipient: string;
  count: number;
  placeCounts: Record<string, number>;
  quantity: string;
  places: string;
  note: string;
}

function recipientText(recipient: string): string {
  if (recipient === "") {
    return "";
  }
  return ", to " + recipient;
}

function takingRow(line: TakingLine): TakingRow {
  return { key: line.character + "|" + line.itemId + "|" + line.recipient, itemId: line.itemId, character: line.character, recipient: line.recipient, count: line.count, placeCounts: line.places, quantity: line.count + "×", places: takingPlaces(line) + recipientText(line.recipient), note: "" };
}

export interface CardLine {
  key: string;
  itemId: number;
  quantity: string;
  detail: string;
}

export interface SendGroup {
  key: string;
  label: string;
  lines: CardLine[];
}

export interface CharacterCard {
  key: string;
  title: string;
  isYou: boolean;
  receives: CardLine[];
  buys: MaterialRow[];
  buyGroups: BuyGroup<MaterialRow>[];
  crafts: CardLine[];
  sends: SendGroup[];
  bank: CardLine[];
  bags: CardLine[];
}

function partsText(parts: Record<string, number>): string {
  const texts: string[] = [];
  const places: Record<string, number> = {};
  for (const part of Object.keys(parts)) {
    if (part === "crafted") {
      texts.push(parts[part] + " crafted");
    } else {
      places[part] = parts[part];
    }
  }
  if (Object.keys(places).length > 0) {
    texts.unshift(placesText(places));
  }
  return texts.join(", ");
}

function cardLines(items: Map<string, CountedItem>, keyPrefix: string): CardLine[] {
  const lines: CardLine[] = [];
  for (const [key, item] of items) {
    lines.push({ key: keyPrefix + key, itemId: Number(key), quantity: item.count + "×", detail: partsText(item.parts) });
  }
  return lines;
}

function receivedLines(items: Map<string, CountedItem>): CardLine[] {
  const lines: CardLine[] = [];
  for (const [key, item] of items) {
    const separator = key.lastIndexOf("|");
    lines.push({ key: "receive|" + key, itemId: Number(key.slice(separator + 1)), quantity: item.count + "×", detail: "from " + key.slice(0, separator) });
  }
  return lines;
}

function craftLines(items: Map<string, CountedItem>): CardLine[] {
  const lines: CardLine[] = [];
  for (const [key, item] of items) {
    lines.push({ key: "craft|" + key, itemId: Number(key), quantity: item.count + "×", detail: "" });
  }
  return lines;
}

function sendGroups(tally: CharacterTally, ownName: string): SendGroup[] {
  const groups: SendGroup[] = [];
  for (const [recipient, items] of tally.sends) {
    let label = "Send to " + recipient;
    if (recipient === ownName) {
      label = "Send to " + recipient + " (your crafter)";
    }
    groups.push({ key: recipient, label: label, lines: cardLines(items, "send|" + recipient + "|") });
  }
  return groups;
}

function isBoughtBy(buyer: string): (row: MaterialRow) => boolean {
  return function boughtByBuyer(row: MaterialRow): boolean {
    return row.buyer === buyer;
  };
}

function cardOf(tally: CharacterTally, ownName: string, materials: MaterialRow[]): CharacterCard {
  const isYou = tally.name === ownName;
  let buyer = tally.name;
  if (isYou) {
    buyer = "";
  }
  const buys = materials.filter(isBoughtBy(buyer));
  return {
    key: tally.name,
    title: tally.name,
    isYou: isYou,
    receives: receivedLines(tally.receives),
    buys: buys,
    buyGroups: buyGroups(buys),
    crafts: craftLines(tally.crafts),
    sends: sendGroups(tally, ownName),
    bank: cardLines(tally.bank, "bank|"),
    bags: cardLines(tally.bags, "bags|")
  };
}

function cardOrder(card: CharacterCard, ownName: string): number {
  if (card.isYou) {
    return 3;
  }
  for (const group of card.sends) {
    if (group.key !== ownName) {
      return 0;
    }
  }
  if (card.crafts.length > 0) {
    return 1;
  }
  return 2;
}

function characterCards(tallies: CharacterTally[], ownName: string, materials: MaterialRow[]): CharacterCard[] {
  const cards = tallies.map(function cardOfTally(tally) {
    return cardOf(tally, ownName, materials);
  });
  function compareCards(first: CharacterCard, second: CharacterCard): number {
    return cardOrder(first, ownName) - cardOrder(second, ownName) || first.title.localeCompare(second.title);
  }
  return cards.filter(hasCardContent).sort(compareCards);
}

function hasCardContent(card: CharacterCard): boolean {
  return card.receives.length + card.buys.length + card.crafts.length + card.sends.length + card.bank.length + card.bags.length > 0;
}

function compareByCost(first: MaterialRow, second: MaterialRow): number {
  return second.cost - first.cost;
}

function addUnboughtCost(total: number, row: MaterialRow): number {
  if (row.bought) {
    return total;
  }
  return total + row.cost;
}

function isBoughtRow(row: MaterialRow): boolean {
  return row.bought;
}

function isNotBoughtRow(row: MaterialRow): boolean {
  return !row.bought;
}

function exportLine(row: MaterialRow): ExportLine {
  return { itemId: row.itemId, quantity: row.count, fromVendor: row.fromVendor };
}

export interface StageRow {
  key: string;
  title: string;
  training: string;
  trainers: RecipeSourceView | null;
  cost: number;
  runningTotal: number;
  steps: StepRow[];
  lessons: LessonRow[];
  trainerLessons: string;
  lessonTrainers: RecipeSourceView | null;
  hasLessons: boolean;
  materials: MaterialRow[];
  materialGroups: BuyGroup<MaterialRow>[];
  hasMaterials: boolean;
  taking: TakingRow[];
  hasTaking: boolean;
  altCrafts: AltCraft[];
  cards: CharacterCard[];
  allBought: boolean;
  tickAllLabel: string;
  stillToBuy: number;
  exportName: string;
  toBuy: ExportLine[];
  hasToBuy: boolean;
}

function needsTraining(rank: SkillRank, planFrom: number): boolean {
  return rank !== SKILL_RANKS[0] && planFrom <= rank.from;
}

function trainingLine(rank: SkillRank, planFrom: number): string {
  if (!needsTraining(rank, planFrom)) {
    return "";
  }
  return "First train " + rank.name + " (from skill " + rank.trainFrom + ", level " + rank.characterLevel + ")";
}

function trainersFor(rank: SkillRank, guide: Guide): RecipeSourceView | null {
  if (!needsTraining(rank, guide.from)) {
    return null;
  }
  return trainerSource(guide.profession, rank.name);
}

function isFromPattern(lesson: GuideLesson): boolean {
  return lesson.teachingItemId !== null;
}

function isFromTrainer(lesson: GuideLesson): boolean {
  return lesson.teachingItemId === null;
}

function tickAllLabel(allBought: boolean): string {
  if (allBought) {
    return "Untick all";
  }
  return "Tick all";
}

function stageRow(saved: SavedGuide, planned: PlannedStage, context: CrafterContext): StageRow {
  const guide = saved.guide;
  const rank = planned.rank;
  const fromTrainer = planned.lessons.filter(isFromTrainer);
  const trainers = trainersFor(rank, guide);
  let lessonTrainers: RecipeSourceView | null = null;
  if (trainers === null && fromTrainer.length > 0) {
    lessonTrainers = trainerSource(guide.profession, rank.name);
  }
  const materials = planned.shopping.map(function rowOf(line) {
    return materialRow(saved, rank, line);
  }).sort(compareByCost);
  const taking = planned.taking.map(takingRow);
  const allBought = materials.length > 0 && materials.every(isBoughtRow);
  return {
    key: rank.name,
    title: rank.name + " " + Math.max(rank.from, guide.from) + " → " + Math.min(rank.to, guide.to),
    training: trainingLine(rank, guide.from),
    trainers: trainers,
    cost: planned.cost,
    runningTotal: planned.runningTotal,
    steps: planned.steps.map(function rowOf(step) {
      return stepRow(step, context, guide.profession);
    }),
    lessons: planned.lessons.filter(isFromPattern).map(function rowOf(lesson) {
      return lessonRow(guide.profession, lesson);
    }),
    trainerLessons: trainerLessonsText(fromTrainer),
    lessonTrainers: lessonTrainers,
    hasLessons: planned.lessons.length > 0,
    materials: materials,
    materialGroups: buyGroups(materials),
    hasMaterials: materials.length > 0,
    taking: taking,
    hasTaking: taking.length > 0,
    altCrafts: planned.altCrafts,
    cards: characterCards(planned.tallies, context.name, materials),
    allBought: allBought,
    tickAllLabel: tickAllLabel(allBought),
    stillToBuy: materials.reduce(addUnboughtCost, 0),
    exportName: guide.profession + " " + rank.name,
    toBuy: materials.filter(isNotBoughtRow).map(exportLine),
    hasToBuy: !allBought && materials.length > 0
  };
}

export function stageRows(saved: SavedGuide, skill: number | null, character: Character | null): StageRow[] {
  const context = crafterContext(character, saved.guide.profession, skill);
  return planStages(saved, context).map(function rowOf(planned) {
    return stageRow(saved, planned, context);
  });
}

function keyOfRow(row: MaterialRow): string {
  return row.key;
}

export function toggleStageBought(saved: SavedGuide, stage: StageRow): void {
  const keys = stage.materials.map(keyOfRow);
  saved.boughtMaterials = saved.boughtMaterials.filter(function isOtherStage(key) {
    return keys.indexOf(key) === -1;
  });
  if (!stage.allBought) {
    saved.boughtMaterials = saved.boughtMaterials.concat(keys);
  }
  saveSettings();
}

export interface ShoppingRow {
  key: number;
  itemId: number;
  count: number;
  fromVendor: boolean;
  quantity: string;
  cost: number;
  hasPrice: boolean;
}

function compareShoppingRows(first: ShoppingRow, second: ShoppingRow): number {
  return second.cost - first.cost;
}

export function shoppingRows(stages: StageRow[]): ShoppingRow[] {
  const counts = new Map<number, number>();
  const rows = new Map<number, ShoppingRow>();
  for (const stage of stages) {
    for (const material of stage.materials) {
      if (material.bought) {
        continue;
      }
      const count = (counts.get(material.itemId) || 0) + material.count;
      const row = rows.get(material.itemId) || { key: material.itemId, itemId: material.itemId, count: 0, fromVendor: material.fromVendor, quantity: "", cost: 0, hasPrice: material.hasPrice };
      row.cost += material.cost;
      row.count = count;
      row.quantity = count + "×";
      counts.set(material.itemId, count);
      rows.set(material.itemId, row);
    }
  }
  return Array.from(rows.values()).sort(compareShoppingRows);
}

export interface CharacterTaking {
  key: string;
  character: string;
  rows: TakingRow[];
}

function addPlaceCounts(total: Record<string, number>, added: Record<string, number>): Record<string, number> {
  const summed = Object.assign({}, total);
  for (const place of Object.keys(added)) {
    summed[place] = (summed[place] || 0) + added[place];
  }
  return summed;
}

function summedTakingRow(known: TakingRow | undefined, row: TakingRow): TakingRow {
  let count = row.count;
  let placeCounts = row.placeCounts;
  if (known !== undefined) {
    count += known.count;
    placeCounts = addPlaceCounts(known.placeCounts, row.placeCounts);
  }
  return { key: row.key, itemId: row.itemId, character: row.character, recipient: row.recipient, count: count, placeCounts: placeCounts, quantity: count + "×", places: placesText(placeCounts) + recipientText(row.recipient), note: row.note };
}

function sendsToAnAlt(row: TakingRow): boolean {
  return row.recipient !== "";
}

function craftsFirst(row: TakingRow): boolean {
  return row.note !== "";
}

function groupOrder(group: CharacterTaking): number {
  if (group.rows.some(sendsToAnAlt)) {
    return 0;
  }
  if (group.rows.some(craftsFirst)) {
    return 1;
  }
  return 2;
}

function compareByCharacter(first: CharacterTaking, second: CharacterTaking): number {
  return groupOrder(first) - groupOrder(second) || first.character.localeCompare(second.character);
}

function nameOf(character: Character | null): string {
  if (character === null) {
    return "";
  }
  return character.displayName;
}

function altCraftsOfStage(stage: StageRow): AltCraft[] {
  return stage.altCrafts;
}

function altCraftNote(craft: AltCraft, hasStock: boolean): string {
  let note = "craft " + craft.crafts;
  if (hasStock) {
    note += " more";
  } else {
    note += "× " + craftingItem(craft.itemId).name;
  }
  for (const itemId of Object.keys(craft.buys)) {
    note += ", buy " + craft.buys[itemId] + "× " + craftingItem(Number(itemId)).name;
  }
  return note;
}

function addAltCraft(rows: Map<string, TakingRow>, craft: AltCraft): void {
  const key = craft.crafter + "|" + craft.itemId + "|";
  const sent = rows.get(key);
  if (sent !== undefined) {
    sent.note = altCraftNote(craft, true);
    return;
  }
  rows.set(key, { key: key, itemId: craft.itemId, character: craft.crafter, recipient: "", count: 0, placeCounts: {}, quantity: "", places: "", note: altCraftNote(craft, false) });
}

export function otherCharacterTaking(stages: StageRow[], character: Character | null): CharacterTaking[] {
  const ownName = nameOf(character);
  const byCharacter = new Map<string, Map<string, TakingRow>>();
  for (const stage of stages) {
    for (const row of stage.taking) {
      if (row.character === ownName && row.recipient === "") {
        continue;
      }
      const rows = byCharacter.get(row.character) || new Map<string, TakingRow>();
      rows.set(row.key, summedTakingRow(rows.get(row.key), row));
      byCharacter.set(row.character, rows);
    }
  }
  for (const craft of summedAltCrafts(stages.map(altCraftsOfStage))) {
    const rows = byCharacter.get(craft.crafter) || new Map<string, TakingRow>();
    addAltCraft(rows, craft);
    byCharacter.set(craft.crafter, rows);
  }
  const groups: CharacterTaking[] = [];
  byCharacter.forEach(function groupOf(rows, name) {
    groups.push({ key: name, character: name, rows: Array.from(rows.values()) });
  });
  return groups.sort(compareByCharacter);
}

export function bankTaking(stages: StageRow[], character: Character | null): TakingRow[] {
  const ownName = nameOf(character);
  const rows = new Map<string, TakingRow>();
  for (const stage of stages) {
    for (const row of stage.taking) {
      if (row.character === ownName && row.recipient === "") {
        rows.set(row.key, summedTakingRow(rows.get(row.key), row));
      }
    }
  }
  const inBank: TakingRow[] = [];
  for (const row of rows.values()) {
    const placeCounts: Record<string, number> = {};
    for (const place of ["bank", "mail"]) {
      if (row.placeCounts[place]) {
        placeCounts[place] = row.placeCounts[place];
      }
    }
    const count = (placeCounts.bank || 0) + (placeCounts.mail || 0);
    if (count > 0) {
      inBank.push(Object.assign({}, row, { count: count, placeCounts: placeCounts, quantity: count + "×", places: placesText(placeCounts) }));
    }
  }
  return inBank;
}

function addStageStillToBuy(total: number, stage: StageRow): number {
  return total + stage.stillToBuy;
}

export function costStillToBuy(stages: StageRow[]): number {
  return stages.reduce(addStageStillToBuy, 0);
}

export interface GuideSummary {
  title: string;
  made: string;
  progress: string;
  total: number;
  stuck: string;
}

function addDoneSteps(total: number, row: StepRow): number {
  if (!row.done) {
    return total;
  }
  return total + row.indexes.length;
}

function countDoneSteps(total: number, stage: StageRow): number {
  return stage.steps.reduce(addDoneSteps, total);
}

export function guideSummary(saved: SavedGuide, stages: StageRow[]): GuideSummary {
  const guide = saved.guide;
  let stuck = "";
  if (guide.stuckAt !== null) {
    stuck = "No recipe with known prices gives skill at " + guide.stuckAt + ". Connect your WoW folder for more prices, or check the auction house for patterns.";
  }
  return {
    title: guide.profession + " " + guide.from + " → " + guide.to,
    made: "Prices from " + shortDateTime(saved.createdAt),
    progress: stages.reduce(countDoneSteps, 0) + " of " + guide.steps.length + " steps done",
    total: guide.total,
    stuck: stuck
  };
}
