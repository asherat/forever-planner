import { reactive } from "vue";
import "../legacy.ts";
import { COMPARED_SKILLS, MADE_EARLIER, SKILL_RANKS, TICKED_PREP, WORKING_OVERTIME_RANKS, buildGuide, levelingCosts, planStepMaterials, professionRecipes, recipeColor, recipeLevels, skillAfterCrafts, skillRankAt, stepCraftCheck, stepName, tickedPrepCount, toolCategory, workingOvertimeBonus } from "../profession-guide.ts";
import type { CraftCheck, Guide, GuideLesson, GuideStep, MadeForStep, RecipeLevels, SkillRank } from "../profession-guide.ts";
import { INVENTORY_PLACES, aggregatePlans, buyOffer, cheapestRecipeFor, collectNodes, craftingItem, includedInventoryCharacters } from "../crafting-plan.ts";
import type { CrafterLookup, Plan, PlanNode, Recipe, ShoppingLine, TakingLine } from "../crafting-plan.ts";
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
        const categoryId = window.FOREVER_TOOLS.items[itemId];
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

function skippedRecipesOf(saved: SavedGuide | null): number[] {
  if (saved === null || !saved.guide.skippedRecipeIds) {
    return [];
  }
  return saved.guide.skippedRecipeIds;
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

export function isStepDone(saved: SavedGuide, step: GuideStep, index: number, skill: number | null): boolean {
  if (saved.doneSteps.indexOf(index) !== -1) {
    return true;
  }
  return skill !== null && skill >= step.to;
}

function recipeById(profession: string, recipeId: number): Recipe | null {
  for (const recipe of professionRecipes(profession)) {
    if (recipe.id === recipeId) {
      return recipe;
    }
  }
  return null;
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

interface SourceCandidate {
  source: MaterialSource;
  label: string;
  total: number;
}

function chosenSource(node: PlanNode): MaterialSource | null {
  if (node.craftCount > 0) {
    return "craft";
  }
  if (node.buyQuantity > 0 && node.buyOffer !== null && node.buyOffer.where === "vendor") {
    return "vendor";
  }
  if (node.buyQuantity > 0) {
    return "ah";
  }
  return null;
}

function recommendedSource(node: PlanNode): MaterialSource {
  if (node.recommended === "craft") {
    return "craft";
  }
  const offer = buyOffer(node.itemId);
  if (offer !== null && offer.where === "vendor") {
    return "vendor";
  }
  return "ah";
}

function craftLabel(character: Character | null, profession: string, recipe: Recipe): string {
  const crafter = crafterElsewhere(character, profession, recipe);
  if (crafter === null) {
    return "Craft";
  }
  return "Craft · " + crafter.displayName;
}

function sourceCandidates(node: PlanNode, character: Character | null, profession: string): SourceCandidate[] {
  const candidates: SourceCandidate[] = [];
  if (node.vendorTotal !== null) {
    candidates.push({ source: "vendor", label: "Vendor", total: node.vendorTotal });
  } else if (node.auctionTotal !== null) {
    candidates.push({ source: "ah", label: "AH", total: node.auctionTotal });
  }
  const recipe = node.recipe || cheapestRecipeFor(node.itemId);
  if (recipe !== null && recipe.profession !== profession && node.craftTotal !== null && canCraftFor(character, profession)(recipe)) {
    candidates.push({ source: "craft", label: craftLabel(character, profession, recipe), total: node.craftTotal });
  }
  return candidates;
}

function cheapestCandidate(candidates: SourceCandidate[]): MaterialSource {
  let cheapest = candidates[0];
  for (const candidate of candidates) {
    if (candidate.total < cheapest.total) {
      cheapest = candidate;
    }
  }
  return cheapest.source;
}

function isCraftedInThisPlan(node: PlanNode, profession: string): boolean {
  return node.craftCount > 0 && node.recipe !== null && node.recipe.profession === profession;
}

function sourceOptions(node: PlanNode, character: Character | null, profession: string): SourceOption[] {
  const remaining = node.quantity - node.ownUsed;
  const candidates = sourceCandidates(node, character, profession);
  if (remaining <= 0 || candidates.length === 0 || isCraftedInThisPlan(node, profession)) {
    return [];
  }
  let recommended = recommendedSource(node);
  if (!candidates.some(function offersRecommended(candidate) { return candidate.source === recommended; })) {
    recommended = cheapestCandidate(candidates);
  }
  const chosen = chosenSource(node);
  return candidates.map(function optionOf(candidate): SourceOption {
    let classes = "material-source";
    if (candidate.source === chosen) {
      classes += " material-source-chosen";
    }
    if (candidate.source === recommended) {
      classes += " material-source-recommended";
    }
    return { key: candidate.source, source: candidate.source, label: candidate.label, cost: Math.round(candidate.total * remaining / node.quantity), classes: classes };
  });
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

function madeInStepAbove(node: PlanNode, key: string): MaterialTreeRow {
  const made = node.craftCount + tickedPrepCount(node);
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

function summedTotal(first: number | null, second: number | null): number | null {
  if (first === null || second === null) {
    return null;
  }
  return first + second;
}

function combinedNode(first: PlanNode, second: PlanNode): PlanNode {
  return {
    itemId: first.itemId,
    quantity: first.quantity + second.quantity,
    available: first.available,
    mode: first.mode,
    taken: first.taken.concat(second.taken),
    ownUsed: first.ownUsed + second.ownUsed,
    buyQuantity: first.buyQuantity + second.buyQuantity,
    buyOffer: first.buyOffer || second.buyOffer,
    craftCount: first.craftCount + second.craftCount,
    recipe: first.recipe || second.recipe,
    children: combinedNodes(first.children.concat(second.children), []),
    cost: first.cost + second.cost,
    missingPrice: first.missingPrice || second.missingPrice,
    canCraft: first.canCraft || second.canCraft,
    vendorTotal: summedTotal(first.vendorTotal, second.vendorTotal),
    auctionTotal: summedTotal(first.auctionTotal, second.auctionTotal),
    craftTotal: summedTotal(first.craftTotal, second.craftTotal),
    crafter: first.crafter || second.crafter,
    recommended: first.recommended,
    stockOwner: first.stockOwner || second.stockOwner
  };
}

function isMadeAbove(node: PlanNode, madeAbove: number[]): boolean {
  return (node.craftCount > 0 || tickedPrepCount(node) > 0) && madeAbove.indexOf(node.itemId) !== -1;
}

function nodeGroup(node: PlanNode, madeAbove: number[]): string {
  if (isMadeAbove(node, madeAbove)) {
    return node.itemId + ":above";
  }
  return String(node.itemId);
}

function lastWithItem(nodes: PlanNode[], itemId: number): number {
  let last = -1;
  nodes.forEach(function checkItem(node, index) {
    if (node.itemId === itemId) {
      last = index;
    }
  });
  return last;
}

function combinedNodes(nodes: PlanNode[], madeAbove: number[]): PlanNode[] {
  const groups: string[] = [];
  const combined: PlanNode[] = [];
  for (const node of nodes) {
    const group = nodeGroup(node, madeAbove);
    const position = groups.indexOf(group);
    if (position === -1) {
      const after = lastWithItem(combined, node.itemId) + 1 || combined.length;
      groups.splice(after, 0, group);
      combined.splice(after, 0, node);
    } else {
      combined[position] = combinedNode(combined[position], node);
    }
  }
  return combined;
}

function rootNodes(plans: Plan[]): PlanNode[] {
  return plans.map(function rootOf(plan) {
    return plan.root;
  });
}

function materialTreeRow(node: PlanNode, character: Character | null, profession: string, key: string, madeAbove: number[]): MaterialTreeRow {
  if (isMadeAbove(node, madeAbove)) {
    return madeInStepAbove(node, key);
  }
  const options = sourceOptions(node, character, profession);
  const children: MaterialTreeRow[] = [];
  if (node.craftCount > 0) {
    node.children.forEach(function childRow(child, index) {
      children.push(materialTreeRow(child, character, profession, key + "." + index, []));
    });
  }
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

function materialTreeRows(nodes: PlanNode[], character: Character | null, profession: string, keyPrefix: string, madeAbove: number[]): MaterialTreeRow[] {
  return combinedNodes(nodes, madeAbove).map(function rowOf(node) {
    return materialTreeRow(node, character, profession, keyPrefix + nodeGroup(node, madeAbove), madeAbove);
  });
}

function componentNodes(plans: Plan[], itemId: number): PlanNode[] {
  const children: PlanNode[] = [];
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      if (node.itemId === itemId && node.craftCount > 0) {
        children.push(...node.children);
      }
    }
  }
  return children;
}

function plansOfRow(row: StepRow, plans: Map<number, Plan[]>): Plan[] {
  const rowPlans: Plan[] = [];
  for (const index of row.indexes) {
    rowPlans.push(...(plans.get(index) || []));
  }
  return rowPlans;
}

function attachMaterialTrees(row: StepRow, plans: Plan[], character: Character | null, profession: string): void {
  const madeAbove: number[] = [];
  for (const prep of row.prep) {
    madeAbove.push(prep.itemId);
    prep.materialTree = materialTreeRows(componentNodes(plans, prep.itemId), character, profession, "prep:" + prep.itemId + ":", []);
  }
  row.materialTree = materialTreeRows(rootNodes(plans), character, profession, "step:", madeAbove);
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

function cooldownText(profession: string, step: GuideStep, plans: Plan[]): string {
  let crafts = 0;
  let waiting = 0;
  let longest = 0;
  const recipe = recipeById(profession, step.recipeId);
  if (recipe !== null && recipe.cooldown) {
    crafts += step.crafts;
    waiting += recipe.cooldown * step.crafts;
    longest = recipe.cooldown;
  }
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      if (node.recipe !== null && node.recipe.cooldown && node.craftCount > 0) {
        crafts += node.craftCount;
        waiting += node.recipe.cooldown * node.craftCount;
        longest = Math.max(longest, node.recipe.cooldown);
      }
    }
  }
  if (crafts === 0) {
    return "";
  }
  return "Cooldowns: " + crafts + " crafts here have one, about " + durationText(waiting - longest) + " of waiting in all";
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

interface CraftedComponent {
  itemId: number;
  recipe: Recipe;
  count: number;
  givesSkill: boolean;
  ticked: boolean;
}

function craftedComponents(plans: Plan[], profession: string): CraftedComponent[] {
  const components = new Map<number, CraftedComponent>();
  for (const plan of plans) {
    const isForATool = window.FOREVER_TOOLS.items[plan.entry.itemId] !== undefined;
    for (const node of collectNodes(plan.root, []).reverse()) {
      if (node.recipe !== null && node.craftCount > 0) {
        const component = components.get(node.itemId) || { itemId: node.itemId, recipe: node.recipe, count: 0, givesSkill: false, ticked: false };
        component.count += node.craftCount;
        component.givesSkill = component.givesSkill || (node.recipe.profession === profession && !isForATool);
        components.set(node.itemId, component);
      }
    }
  }
  return Array.from(components.values());
}

function prepTicksOf(saved: SavedGuide, stepIndex: number): PrepTick[] {
  return (saved.donePrep || []).filter(function isForStep(tick) {
    return tick.step === stepIndex;
  });
}

function tickedComponents(saved: SavedGuide, stepIndex: number): CraftedComponent[] {
  const components: CraftedComponent[] = [];
  for (const tick of prepTicksOf(saved, stepIndex)) {
    const recipe = recipeById(saved.guide.profession, tick.recipeId);
    if (recipe !== null) {
      components.push({ itemId: tick.itemId, recipe: recipe, count: tick.count, givesSkill: true, ticked: true });
    }
  }
  return components;
}

function madeForSteps(saved: SavedGuide, rowsLeft: StepRow[]): MadeForStep[] {
  const made: MadeForStep[] = [];
  rowsLeft.forEach(function ticksOf(row, position) {
    for (const tick of prepTicksOf(saved, row.index)) {
      made.push({ position: position, itemId: tick.itemId, count: tick.count });
    }
  });
  return made;
}

export function togglePrep(saved: SavedGuide, tick: PrepTick): void {
  const ticks = saved.donePrep || [];
  function isOtherTick(other: PrepTick): boolean {
    return other.step !== tick.step || other.itemId !== tick.itemId;
  }
  const others = ticks.filter(isOtherTick);
  if (others.length === ticks.length) {
    saved.donePrep = ticks.concat([tick]);
  } else {
    saved.donePrep = others;
  }
  saveSettings();
}

function prepRow(component: CraftedComponent, levels: RecipeLevels, from: number, to: number, step: GuideStep, stepIndex: number): PrepRow {
  return {
    key: "prep:" + component.itemId + ":" + component.ticked,
    itemId: component.itemId,
    range: from + " → " + to,
    crafts: component.count + "×",
    bar: skillBar(levels, from, to, recipeColor(levels, from)),
    reagents: component.recipe.reagents.map(function reagentLine(reagent) {
      return reagent[1] * component.count + "× " + craftingItem(reagent[0]).name;
    }).join(", "),
    keep: "Keep them for the " + stepName(step.recipeId, step.itemId),
    materialTree: [],
    done: component.ticked,
    tick: { step: stepIndex, itemId: component.itemId, recipeId: component.recipe.id, count: component.count }
  };
}

function skillAfterComponent(component: CraftedComponent, from: number, step: GuideStep, chanceBonus: number): number {
  const levels = recipeLevels(component.recipe.id);
  if (!component.givesSkill || levels === null) {
    return from;
  }
  return Math.min(step.to - 1, Math.round(skillAfterCrafts(levels, from, component.count, chanceBonus)));
}

function splitIntoCraftRows(row: StepRow, components: CraftedComponent[], chanceBonus: number, character: Character | null, profession: string): void {
  const withoutSkill: string[] = [];
  let skill = row.step.from;
  for (const component of components) {
    const reached = skillAfterComponent(component, skill, row.step, chanceBonus);
    if (reached > skill) {
      row.prep.push(prepRow(component, recipeLevels(component.recipe.id) as RecipeLevels, skill, reached, row.step, row.index));
      skill = reached;
      continue;
    }
    if (!component.ticked && crafterElsewhere(character, profession, component.recipe) === null) {
      withoutSkill.push(component.count + "× " + craftingItem(component.itemId).name);
    }
  }
  const levels = recipeLevels(row.step.recipeId);
  if (skill > row.step.from && levels !== null) {
    row.bar = skillBar(levels, skill, row.step.to, row.step.color);
  }
  row.from = skill;
  if (withoutSkill.length > 0) {
    row.craftFirst = "First craft " + withoutSkill.join(", ");
  }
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

function stepRange(step: GuideStep): string {
  return step.from + " → " + step.to;
}

function addKeptProducts(rowsLeft: StepRow[], consumer: StepRow, plans: Plan[]): void {
  const used = new Map<number, number>();
  const kept = new Map<StepRow, number>();
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      for (const taken of node.taken) {
        if (taken.character === MADE_EARLIER && taken.place !== TICKED_PREP) {
          const producer = rowsLeft[Number(taken.place)];
          used.set(node.itemId, (used.get(node.itemId) || 0) + taken.count);
          kept.set(producer, (kept.get(producer) || 0) + taken.count);
        }
      }
    }
  }
  const uses: string[] = [];
  used.forEach(function partOf(count, itemId) {
    uses.push(count + "× " + craftingItem(itemId).name);
  });
  if (uses.length > 0) {
    consumer.uses = "Uses " + uses.join(", ") + " you made earlier";
  }
  kept.forEach(function noteOn(count, producer) {
    const note = count + " for " + stepName(consumer.step.recipeId, consumer.step.itemId) + " (" + stepRange(consumer.step) + ")";
    if (producer.keep === "") {
      producer.keep = "Keep " + note;
    } else {
      producer.keep += ", " + note;
    }
  });
}

function plannedStepRows(saved: SavedGuide, skill: number | null, character: Character | null): { rows: StepRow[]; plans: Map<number, Plan[]> } {
  const rows: StepRow[] = saved.guide.steps.map(function rowOf(step, index) {
    return { key: index + ":" + step.recipeId, index: index, indexes: [index], step: step, from: step.from, prep: [], bar: skillBar(recipeLevels(step.recipeId), step.from, step.to, step.color), done: isStepDone(saved, step, index, skill), craftFirst: "", keep: "", uses: "", cooldown: cooldownText(saved.guide.profession, step, []), recipe: recipeTooltip(saved.guide.profession, step), tools: toolsText(saved.guide.profession, step), materialTree: [] };
  });
  const rowsLeft = rows.filter(function isLeft(row) {
    return !row.done;
  });
  const made = madeForSteps(saved, rowsLeft);
  const planned = planStepMaterials(rowsLeft.map(function stepOf(row) {
    return row.step;
  }), stepCraftCheck(saved.guide.profession, knownRecipeIds(character, saved.guide.profession), canCraftFor(character, saved.guide.profession), Boolean(saved.guide.usesCooldowns), skippedRecipesOf(saved)), { crafters: craftersFor(character, saved.guide.profession), restChoices: saved.materialChoices || {} }, made);
  const plans = new Map<number, Plan[]>();
  rowsLeft.forEach(function attach(row, position) {
    splitIntoCraftRows(row, tickedComponents(saved, row.index).concat(craftedComponents(planned[position], saved.guide.profession)), workingOvertimeBonus(saved.guide.workingOvertimeRank), character, saved.guide.profession);
    row.cooldown = cooldownText(saved.guide.profession, row.step, planned[position]);
    addKeptProducts(rowsLeft, row, planned[position]);
    plans.set(row.index, planned[position]);
  });
  return { rows: rows, plans: plans };
}

function continuesSameCraft(row: StepRow, next: StepRow): boolean {
  return row.step.recipeId === next.step.recipeId && row.done === next.done && next.prep.length === 0 && next.craftFirst === "";
}

function joinedNotes(first: string, second: string): string {
  if (first === "" || second === "") {
    return first + second;
  }
  return first + ". " + second;
}

function mergedRow(row: StepRow, next: StepRow): StepRow {
  const step = Object.assign({}, row.step, { to: next.step.to, crafts: row.step.crafts + next.step.crafts, cost: row.step.cost + next.step.cost });
  const merged = Object.assign({}, row, { step: step, indexes: row.indexes.concat(next.indexes), keep: joinedNotes(row.keep, next.keep), uses: joinedNotes(row.uses, next.uses), cooldown: joinedNotes(row.cooldown, next.cooldown) });
  const levels = recipeLevels(step.recipeId);
  if (levels !== null) {
    merged.bar = skillBar(levels, row.from, step.to, row.step.color);
  }
  return merged;
}

function mergeSameCraftRows(rows: StepRow[]): StepRow[] {
  const merged: StepRow[] = [];
  for (const row of rows) {
    const last = merged[merged.length - 1];
    if (last !== undefined && continuesSameCraft(last, row)) {
      merged[merged.length - 1] = mergedRow(last, row);
    } else {
      merged.push(row);
    }
  }
  return merged;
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

export interface AltCraft {
  crafter: string;
  itemId: number;
  crafts: number;
  buys: Record<string, number>;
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

interface CountedItem {
  count: number;
  parts: Record<string, number>;
}

interface CardTally {
  name: string;
  receives: Map<string, CountedItem>;
  crafts: Map<string, CountedItem>;
  sends: Map<string, Map<string, CountedItem>>;
  bank: Map<string, CountedItem>;
  bags: Map<string, CountedItem>;
}

function addCounted(items: Map<string, CountedItem>, key: string, count: number, part: string): void {
  const item = items.get(key) || { count: 0, parts: {} };
  item.count += count;
  item.parts[part] = (item.parts[part] || 0) + count;
  items.set(key, item);
}

function tallyOf(tallies: Map<string, CardTally>, name: string): CardTally {
  const known = tallies.get(name);
  if (known !== undefined) {
    return known;
  }
  const tally: CardTally = { name: name, receives: new Map(), crafts: new Map(), sends: new Map(), bank: new Map(), bags: new Map() };
  tallies.set(name, tally);
  return tally;
}

function addSend(tallies: Map<string, CardTally>, sender: string, recipient: string, itemId: number, count: number, part: string): void {
  const tally = tallyOf(tallies, sender);
  const items = tally.sends.get(recipient) || new Map<string, CountedItem>();
  addCounted(items, String(itemId), count, part);
  tally.sends.set(recipient, items);
}

function tallyTaken(tallies: Map<string, CardTally>, node: PlanNode, ownName: string): void {
  const consumer = node.stockOwner || ownName;
  for (const holding of node.taken) {
    if (holding.character === MADE_EARLIER) {
      continue;
    }
    if (holding.character !== consumer) {
      addSend(tallies, holding.character, consumer, node.itemId, holding.count, holding.place);
      if (consumer !== ownName) {
        addCounted(tallyOf(tallies, consumer).receives, holding.character + "|" + node.itemId, holding.count, holding.character);
      }
    } else if (consumer === ownName && holding.place === "bags") {
      addCounted(tallyOf(tallies, ownName).bags, String(node.itemId), holding.count, holding.place);
    } else if (consumer === ownName) {
      addCounted(tallyOf(tallies, ownName).bank, String(node.itemId), holding.count, holding.place);
    }
  }
}

function tallyCraft(tallies: Map<string, CardTally>, node: PlanNode, ownName: string): void {
  if (node.crafter === null || node.crafter === ownName || node.craftCount === 0) {
    return;
  }
  addCounted(tallyOf(tallies, node.crafter).crafts, String(node.itemId), node.craftCount, "crafts");
  const consumer = node.stockOwner || ownName;
  if (consumer !== node.crafter) {
    addSend(tallies, node.crafter, consumer, node.itemId, node.quantity - node.ownUsed, "crafted");
  }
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

function sendGroups(tally: CardTally, ownName: string): SendGroup[] {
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

function cardOf(tally: CardTally, ownName: string, materials: MaterialRow[]): CharacterCard {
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

function characterCards(plans: Plan[], ownName: string, materials: MaterialRow[]): CharacterCard[] {
  const tallies = new Map<string, CardTally>();
  tallyOf(tallies, ownName);
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      tallyTaken(tallies, node, ownName);
      tallyCraft(tallies, node, ownName);
    }
  }
  for (const material of materials) {
    if (material.buyer !== "") {
      tallyOf(tallies, material.buyer);
    }
  }
  const cards: CharacterCard[] = [];
  for (const tally of tallies.values()) {
    cards.push(cardOf(tally, ownName, materials));
  }
  function compareCards(first: CharacterCard, second: CharacterCard): number {
    return cardOrder(first, ownName) - cardOrder(second, ownName) || first.title.localeCompare(second.title);
  }
  return cards.filter(hasCardContent).sort(compareCards);
}

function hasCardContent(card: CharacterCard): boolean {
  return card.receives.length + card.buys.length + card.crafts.length + card.sends.length + card.bank.length + card.bags.length > 0;
}

function altCraftsOf(plans: Plan[], ownName: string): AltCraft[] {
  const crafts = new Map<string, AltCraft>();
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      if (node.crafter === null || node.crafter === ownName || node.craftCount === 0) {
        continue;
      }
      const key = node.crafter + "|" + node.itemId;
      const craft = crafts.get(key) || { crafter: node.crafter, itemId: node.itemId, crafts: 0, buys: {} };
      craft.crafts += node.craftCount;
      for (const child of node.children) {
        if (child.buyQuantity > 0) {
          craft.buys[child.itemId] = (craft.buys[child.itemId] || 0) + child.buyQuantity;
        }
      }
      crafts.set(key, craft);
    }
  }
  return Array.from(crafts.values());
}

function isFromACharacter(line: TakingLine): boolean {
  return line.character !== MADE_EARLIER;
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

function addStepCost(total: number, row: StepRow): number {
  return total + row.step.cost;
}

function addLessonCost(total: number, lesson: GuideLesson): number {
  return total + lesson.cost;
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

export function stageRows(saved: SavedGuide, skill: number | null, character: Character | null): StageRow[] {
  const guide = saved.guide;
  const planned = plannedStepRows(saved, skill, character);
  const steps = planned.rows;
  const stages: StageRow[] = [];
  let runningTotal = 0;
  for (const rank of SKILL_RANKS) {
    const stageSteps = steps.filter(function isInRank(row) {
      return skillRankAt(row.step.from) === rank;
    });
    const stageLessons = guide.lessons.filter(function isInRank(lesson) {
      return skillRankAt(lesson.learnAt) === rank;
    });
    if (stageSteps.length === 0 && stageLessons.length === 0) {
      continue;
    }
    const cost = stageSteps.reduce(addStepCost, 0) + stageLessons.reduce(addLessonCost, 0);
    const fromTrainer = stageLessons.filter(isFromTrainer);
    const trainers = trainersFor(rank, guide);
    let lessonTrainers: RecipeSourceView | null = null;
    if (trainers === null && fromTrainer.length > 0) {
      lessonTrainers = trainerSource(guide.profession, rank.name);
    }
    runningTotal += cost;
    const stagePlans: Plan[] = [];
    for (const row of stageSteps) {
      stagePlans.push(...plansOfRow(row, planned.plans));
    }
    const shownSteps = mergeSameCraftRows(stageSteps);
    for (const row of shownSteps) {
      attachMaterialTrees(row, plansOfRow(row, planned.plans), character, guide.profession);
    }
    const totals = aggregatePlans(stagePlans);
    const materials = totals.shopping.map(function rowOf(line) {
      return materialRow(saved, rank, line);
    }).sort(compareByCost);
    const taking = totals.taking.filter(isFromACharacter).map(takingRow);
    const allBought = materials.length > 0 && materials.every(isBoughtRow);
    const stage: StageRow = {
      key: rank.name,
      title: rank.name + " " + Math.max(rank.from, guide.from) + " → " + Math.min(rank.to, guide.to),
      training: trainingLine(rank, guide.from),
      trainers: trainers,
      cost: cost,
      runningTotal: runningTotal,
      steps: shownSteps,
      lessons: stageLessons.filter(isFromPattern).map(function rowOf(lesson) {
        return lessonRow(guide.profession, lesson);
      }),
      trainerLessons: trainerLessonsText(fromTrainer),
      lessonTrainers: lessonTrainers,
      hasLessons: stageLessons.length > 0,
      materials: materials,
      materialGroups: buyGroups(materials),
      hasMaterials: materials.length > 0,
      taking: taking,
      hasTaking: taking.length > 0,
      altCrafts: altCraftsOf(stagePlans, nameOf(character)),
      cards: characterCards(stagePlans, nameOf(character), materials),
      allBought: allBought,
      tickAllLabel: tickAllLabel(allBought),
      stillToBuy: materials.reduce(addUnboughtCost, 0),
      exportName: guide.profession + " " + rank.name,
      toBuy: materials.filter(isNotBoughtRow).map(exportLine),
      hasToBuy: !allBought && materials.length > 0
    };
    stages.push(stage);
  }
  return stages;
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

function summedAltCrafts(stages: StageRow[]): AltCraft[] {
  const summed = new Map<string, AltCraft>();
  for (const stage of stages) {
    for (const craft of stage.altCrafts) {
      const key = craft.crafter + "|" + craft.itemId;
      const known = summed.get(key) || { crafter: craft.crafter, itemId: craft.itemId, crafts: 0, buys: {} };
      known.crafts += craft.crafts;
      for (const itemId of Object.keys(craft.buys)) {
        known.buys[itemId] = (known.buys[itemId] || 0) + craft.buys[itemId];
      }
      summed.set(key, known);
    }
  }
  return Array.from(summed.values());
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
  for (const craft of summedAltCrafts(stages)) {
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
