import { reactive } from "vue";
import "../legacy.ts";
import { WORKING_OVERTIME_RANKS, buildGuide, buildGuideCheckingPatterns, skillRankAt, stepName, toolCategoryOfItem, workingOvertimeBonus } from "../profession-guide.ts";
import type { CraftCheck, Guide, GuideOptions, SkillRank } from "../profession-guide.ts";
import { entriesFor, keyedCache } from "../keyed-cache.ts";
import { INVENTORY_PLACES } from "../crafting-plan.ts";
import { includedInventoryCharacters } from "./price-scope.ts";
import type { CrafterLookup, Recipe } from "../crafting-plan.ts";
import { recipeById, remainingNetCost, skippedRecipesOf, toggledPrepTicks } from "../profession-plan.ts";
import type { CrafterContext } from "../profession-plan.ts";
import { readWowFolder } from "../folder-data.ts";
import { barteringRankOf, choosePerkRank, classKeyOf, knowsRecipe, professionOf, saveSettings, selectedCharacter, setStatus, snapshotOf, state, workingOvertimeRankOf } from "../state.ts";
import type { Character, MaterialSource, PlanPath, PrepTick, SavedGuide } from "../types.ts";
import { classIconUrl, formatMoney } from "../prices.ts";
import type { CharacterLook } from "./profession-checklist.ts";
import { currentSupply } from "./price-scope.ts";

export const PROFESSIONS = ["Alchemy", "Blacksmithing", "Cooking", "Enchanting", "Engineering", "First Aid", "Leatherworking", "Tailoring"];
export const MAX_SKILL = 300;
const SECONDARY_PROFESSIONS = ["Cooking", "First Aid", "Fishing"];
const PRIMARY_PROFESSION_LIMIT = 2;

export const guideForm = reactive({ profession: "", from: 1, to: MAX_SKILL, usesCooldowns: false, workingOvertimeRank: 0 });

export const PLAN_PATHS: PlanPath[] = ["easy", "profit"];

export function openPlanPath(): PlanPath {
  if (state.settings.professionPlanPath === "profit") {
    return "profit";
  }
  return "easy";
}

export function choosePlanPath(path: PlanPath): void {
  state.settings.professionPlanPath = path;
  saveSettings();
}

export function otherPlanPath(path: PlanPath): PlanPath {
  if (path === "profit") {
    return "easy";
  }
  return "profit";
}

export function countsSalesOn(path: PlanPath): boolean {
  return path === "profit";
}

function pathOfGuide(countsAuctionSales: boolean): PlanPath {
  if (countsAuctionSales) {
    return "profit";
  }
  return "easy";
}

function savedGuidesOf(character: Character, path: PlanPath): Record<string, SavedGuide> | undefined {
  if (path === "profit") {
    return character.profitGuides;
  }
  return character.professionGuides;
}

function writableGuidesOf(character: Character, path: PlanPath): Record<string, SavedGuide> {
  if (path === "profit") {
    if (!character.profitGuides) {
      character.profitGuides = {};
    }
    return character.profitGuides;
  }
  if (!character.professionGuides) {
    character.professionGuides = {};
  }
  return character.professionGuides;
}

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

export function savedGuide(character: Character | null, profession: string, path: PlanPath = openPlanPath()): SavedGuide | null {
  if (character === null) {
    return null;
  }
  const guides = savedGuidesOf(character, path);
  if (guides === undefined) {
    return null;
  }
  return guides[profession] || null;
}

function allSavedGuides(character: Character): SavedGuide[] {
  return Object.values(character.professionGuides || {}).concat(Object.values(character.profitGuides || {}));
}

function savedWorkingOvertimeRank(character: Character | null): number {
  return workingOvertimeRankOf(character);
}

export const BARTERING_CHOICES: WorkingOvertimeChoice[] = [
  { rank: 0, label: "None" },
  { rank: 1, label: "Rank 1 (5% off)" },
  { rank: 2, label: "Rank 2 (10% off)" }
];

export function characterBarteringRank(character: Character | null): number {
  return barteringRankOf(character);
}

export function chooseBarteringRank(rank: number): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  choosePerkRank(character, "Bartering", rank);
  saveSettings();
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

export function targetSkill(saved: SavedGuide | null, from: number): number {
  if (saved !== null && saved.guide.to > from) {
    return saved.guide.to;
  }
  return skillRankAt(from).to;
}

function startingSkill(character: Character | null, profession: string): number {
  return Math.max(1, characterSkill(character, profession) || 1);
}

export function chooseProfession(profession: string): void {
  guideForm.profession = profession;
  guideForm.from = startingSkill(selectedCharacter(), profession);
  guideForm.to = targetSkill(savedGuide(selectedCharacter(), profession), guideForm.from);
  guideForm.workingOvertimeRank = savedWorkingOvertimeRank(selectedCharacter());
}

export function boughtKey(rank: SkillRank, itemId: number): string {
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

function moveProfitPlansToTheirTab(): boolean {
  let hasMoved = false;
  for (const character of state.settings.characters) {
    for (const [profession, saved] of Object.entries(character.professionGuides || {})) {
      if (saved.guide.countsAuctionSales) {
        const profitGuides = writableGuidesOf(character, "profit");
        if (!profitGuides[profession]) {
          profitGuides[profession] = saved;
        }
        delete writableGuidesOf(character, "easy")[profession];
        hasMoved = true;
      }
    }
  }
  return hasMoved;
}

function moveBoughtItemsToStages(): void {
  let hasMoved = moveProfitPlansToTheirTab();
  for (const character of state.settings.characters) {
    for (const saved of allSavedGuides(character)) {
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

function isOffered(profession: string): boolean {
  return professionChoices(selectedCharacter()).some(function hasName(choice) {
    return choice.name === profession;
  });
}

export function refreshGuideForm(): void {
  const character = selectedCharacter();
  if (!isOffered(guideForm.profession)) {
    chooseProfession(professionChoices(character)[0].name);
    return;
  }
  guideForm.from = startingSkill(character, guideForm.profession);
  if (guideForm.to <= guideForm.from) {
    guideForm.to = targetSkill(savedGuide(character, guideForm.profession), guideForm.from);
  }
  guideForm.workingOvertimeRank = savedWorkingOvertimeRank(character);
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
  countsAuctionSales: boolean;
  workingOvertimeRank: number;
  skippedRecipeIds: number[];
}

function guideOptions(character: Character, request: GuideRequest, ignored: string[]): GuideOptions {
  return { knownRecipeIds: knownRecipeIds(character, request.profession), canCraft: canCraftFor(character, request.profession, ignored), ownedTools: ownedToolCategories(), usesCooldowns: request.usesCooldowns, countsAuctionSales: request.countsAuctionSales, workingOvertimeRank: request.workingOvertimeRank, skippedRecipeIds: request.skippedRecipeIds };
}

function plannedGuide(character: Character, request: GuideRequest, ignored: string[]): Guide {
  return buildGuide(request.profession, request.from, request.to, guideOptions(character, request, ignored), currentSupply());
}

function previousGuide(character: Character, profession: string, path: PlanPath): SavedGuide | null {
  return savedGuide(character, profession, path) || savedGuide(character, profession, otherPlanPath(path));
}

function saveNewGuide(character: Character, request: GuideRequest): void {
  const path = pathOfGuide(request.countsAuctionSales);
  const previous = previousGuide(character, request.profession, path);
  const ignored = ignoredCharactersOf(previous);
  const guide = buildGuideCheckingPatterns(request.profession, request.from, request.to, guideOptions(character, request, ignored), currentSupply());
  let materialChoices = {};
  if (previous !== null && previous.materialChoices) {
    materialChoices = previous.materialChoices;
  }
  writableGuidesOf(character, path)[request.profession] = { createdAt: Date.now(), guide: guide, doneSteps: [], boughtMaterials: [], materialChoices: materialChoices, ignoredCharacters: ignored };
  saveSettings();
}

export function makeGuide(path: PlanPath): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  const from = Math.max(1, Math.min(MAX_SKILL - 1, Math.floor(guideForm.from)));
  const to = Math.max(from + 1, Math.min(MAX_SKILL, Math.floor(guideForm.to)));
  choosePerkRank(character, "Working Overtime", guideForm.workingOvertimeRank);
  saveNewGuide(character, { profession: guideForm.profession, from: from, to: to, usesCooldowns: guideForm.usesCooldowns, countsAuctionSales: countsSalesOn(path), workingOvertimeRank: guideForm.workingOvertimeRank, skippedRecipeIds: skippedRecipesOf(savedGuide(character, guideForm.profession, path)) });
}

function remakeWithSkipped(saved: SavedGuide, skippedRecipeIds: number[]): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  const guide = saved.guide;
  saveNewGuide(character, { profession: guide.profession, from: guide.from, to: guide.to, usesCooldowns: Boolean(guide.usesCooldowns), countsAuctionSales: Boolean(guide.countsAuctionSales), workingOvertimeRank: guide.workingOvertimeRank || 0, skippedRecipeIds: skippedRecipeIds });
}

const NEW_PLAN_MIN_SAVING = 10000;
const NEW_PLAN_MIN_SHARE = 0.1;
const COPPER_PER_SILVER = 100;

export interface NewPlanHint {
  from: number;
  text: string;
}

const newPlanHints = keyedCache<NewPlanHint | null>();

function requestFromSkill(saved: SavedGuide, from: number): GuideRequest {
  const guide = saved.guide;
  return { profession: guide.profession, from: from, to: guide.to, usesCooldowns: Boolean(guide.usesCooldowns), countsAuctionSales: Boolean(guide.countsAuctionSales), workingOvertimeRank: guide.workingOvertimeRank || 0, skippedRecipeIds: skippedRecipesOf(saved) };
}

function comparedNewPlan(saved: SavedGuide, character: Character, skill: number): NewPlanHint | null {
  const from = Math.max(saved.guide.from, skill);
  if (from >= saved.guide.to) {
    return null;
  }
  const ignored = ignoredCharactersOf(saved);
  const supply = currentSupply();
  const context = crafterContext(character, saved.guide.profession, skill, ignored);
  const fresh = plannedGuide(character, requestFromSkill(saved, from), ignored);
  const current = remainingNetCost(saved, context, supply, from);
  const renewed = remainingNetCost(Object.assign({}, saved, { guide: fresh }), context, supply, from);
  const saving = current - renewed;
  if (saving < NEW_PLAN_MIN_SAVING || saving < current * NEW_PLAN_MIN_SHARE) {
    return null;
  }
  return { from: from, text: "A new plan from " + from + " would cost about " + formatMoney(Math.round(saving / COPPER_PER_SILVER) * COPPER_PER_SILVER) + " less with today's prices, counting the money back." };
}

export function newPlanHint(saved: SavedGuide | null, character: Character | null, skill: number | null): NewPlanHint | null {
  if (saved === null || character === null || skill === null || state.tsm === null || state.tsm.scope === null) {
    return null;
  }
  const entries = entriesFor(newPlanHints, [saved, saved.guide, state.tsm, state.disenchant, state.inventory, snapshotOf(character), skill, barteringRankOf(character), ignoredCharactersOf(saved).join("|"), JSON.stringify(saved.materialChoices || {})]);
  if (!entries.has(0)) {
    entries.set(0, comparedNewPlan(saved, character, skill));
  }
  return entries.get(0) || null;
}

export function remakeFromSkill(saved: SavedGuide, from: number): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  saveNewGuide(character, requestFromSkill(saved, from));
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

export function discardGuide(profession: string, path: PlanPath): void {
  const character = selectedCharacter();
  if (character === null) {
    return;
  }
  delete writableGuidesOf(character, path)[profession];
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

export function isSecondary(name: string): boolean {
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

export function madeLine(made: string, skill: number | null): string {
  if (skill === null) {
    return made;
  }
  return made + " · your skill " + skill;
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

export function togglePrep(saved: SavedGuide, tick: PrepTick): void {
  saved.donePrep = toggledPrepTicks(saved.donePrep || [], tick);
  saveSettings();
}

export function ignoredCharactersOf(saved: SavedGuide | null): string[] {
  if (saved === null) {
    return [];
  }
  return saved.ignoredCharacters || [];
}

export function toggleIgnoredCharacter(saved: SavedGuide, name: string): void {
  saved.ignoredCharacters = toggled(ignoredCharactersOf(saved), name);
  saveSettings();
}

function craftsItself(character: Character | null, profession: string, recipe: Recipe): boolean {
  return recipe.profession === profession || professionOf(snapshotOf(character), recipe.profession) !== null;
}

function otherCrafter(character: Character | null, recipe: Recipe, ignored: string[]): Character | null {
  const snapshot = snapshotOf(character);
  if (character === null || snapshot === null) {
    return null;
  }
  for (const other of state.settings.characters) {
    const otherSnapshot = snapshotOf(other);
    if (other.slug !== character.slug && ignored.indexOf(other.displayName) === -1 && otherSnapshot !== null && otherSnapshot.ruleset === snapshot.ruleset && otherSnapshot.faction === snapshot.faction && knowsRecipe(otherSnapshot, recipe.profession, recipe.id)) {
      return other;
    }
  }
  return null;
}

function crafterElsewhere(character: Character | null, profession: string, recipe: Recipe, ignored: string[]): Character | null {
  if (craftsItself(character, profession, recipe)) {
    return null;
  }
  return otherCrafter(character, recipe, ignored);
}

function craftersFor(character: Character | null, profession: string, ignored: string[]): CrafterLookup {
  return function crafterOf(recipe: Recipe): string | null {
    const crafter = crafterElsewhere(character, profession, recipe, ignored);
    if (crafter === null) {
      return null;
    }
    return crafter.displayName;
  };
}

function canCraftFor(character: Character | null, profession: string, ignored: string[]): CraftCheck {
  return function canCraft(recipe: Recipe): boolean {
    return craftsItself(character, profession, recipe) || otherCrafter(character, recipe, ignored) !== null;
  };
}

export function crafterContext(character: Character | null, profession: string, skill: number | null, ignored: string[]): CrafterContext {
  return { name: nameOf(character), skill: skill, knownRecipeIds: knownRecipeIds(character, profession), canCraft: canCraftFor(character, profession, ignored), crafterElsewhere: craftersFor(character, profession, ignored), ignoredCharacters: ignored };
}

export function nameClassOf(classKey: string): string {
  if (classKey === "") {
    return "class-name";
  }
  return "class-name class-name-" + classKey.toLowerCase();
}

export function characterLook(name: string): CharacterLook {
  const classKey = classKeyOf(name);
  return { icon: classIconUrl(classKey), nameClass: nameClassOf(classKey) };
}

export function toggleTask(saved: SavedGuide, key: string): void {
  saved.doneTasks = toggled(saved.doneTasks || [], key);
  saveSettings();
}

export function nameOf(character: Character | null): string {
  if (character === null) {
    return "";
  }
  return character.displayName;
}
