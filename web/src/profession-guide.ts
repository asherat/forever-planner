import { moneyBackForCount, moneyBackOf } from "./money-back.ts";
import type { MoneyBack } from "./money-back.ts";
import "./legacy.ts";
import type { CraftingEntry, Holding, Plan, PlanMode, PlanNode, PlanOptions, Recipe, StockPool, Supply } from "./crafting-plan.ts";
import { MAX_RECIPE_DEPTH, buyOffer, buyOneOffer, cheapestRecipeFor, collectNodes, createStockPool, isCheaperToCraft, marketCost, planEntries } from "./crafting-plan.ts";

export type RecipeLevels = [number, number, number, number];
export type RecipeColor = "orange" | "yellow" | "green" | "grey";

export interface ToolCategory {
  name: string;
  type: number;
  mask: number;
  itemId: number | null;
}

export interface Tools {
  categories: Record<string, ToolCategory>;
  items: Record<string, number>;
}

export interface GuideStep {
  recipeId: number;
  itemId: number | null;
  from: number;
  to: number;
  crafts: number;
  unitCost: number;
  cost: number;
  color: RecipeColor;
  reagents: [number, number][];
  tools?: number[];
  toolCost?: number;
  makes?: number;
  colorTo?: RecipeColor;
  craftedForPoints?: number[];
  extraCrafts?: [number, number][];
  backSoFar?: number;
}

export interface GuideOptions {
  knownRecipeIds: number[];
  canCraft: CraftCheck;
  ownedTools: number[];
  usesCooldowns?: boolean;
  countsAuctionSales?: boolean;
  workingOvertimeRank?: number;
  skippedRecipeIds?: number[];
  leftOutRecipeIds?: number[];
}

export interface GuideLesson {
  recipeId: number;
  itemId: number | null;
  learnAt: number;
  teachingItemId: number | null;
  cost: number;
}

export interface GuideMaterial {
  itemId: number;
  quantity: number;
  cost: number;
  craft: boolean;
}

export interface Guide {
  profession: string;
  from: number;
  to: number;
  steps: GuideStep[];
  lessons: GuideLesson[];
  materials: GuideMaterial[];
  total: number;
  moneyBack?: number;
  stuckAt: number | null;
  usesCooldowns?: boolean;
  countsAuctionSales?: boolean;
  workingOvertimeRank?: number;
  skippedRecipeIds?: number[];
  leftOutRecipeIds?: number[];
  skipCosts?: GuideSkipCost[];
}

interface GuideSkipCost {
  recipeId: number;
  extra: number;
  stuckAt: number | null;
  spendsMore?: number;
}

export interface SkillRank {
  name: string;
  from: number;
  to: number;
  trainFrom: number;
  characterLevel: number;
}

export const SKILL_RANKS: SkillRank[] = [
  { name: "Apprentice", from: 1, to: 75, trainFrom: 1, characterLevel: 5 },
  { name: "Journeyman", from: 75, to: 150, trainFrom: 50, characterLevel: 10 },
  { name: "Expert", from: 150, to: 225, trainFrom: 125, characterLevel: 20 },
  { name: "Artisan", from: 225, to: 300, trainFrom: 200, characterLevel: 35 }
];

const SWITCH_SAVING = 0.1;
const LOOKAHEAD_POINTS = 5;
const EASY_SPEND_MARGIN = 0.1;
const MORE_PATTERN_ROUNDS = 3;

export const MADE_EARLIER = "made earlier";
export const TICKED_PREP = "ticked";

export interface MadeForStep {
  position: number;
  itemId: number;
  count: number;
}

interface RecipeInfo {
  recipe: Recipe;
  levels: RecipeLevels;
  learnCost: number | null;
  isKnown: boolean;
  isLearnedAnyway: boolean;
  chanceBonus: number;
}

interface Part {
  info: RecipeInfo;
  perCraft: number;
}

interface CandidateInput {
  itemId: number;
  quantity: number;
  unitCost: number;
  parts: Part[];
  ownCraft: OwnCraft | null;
}

interface OwnCraft {
  unitCost: number;
  parts: Part[];
}

interface Candidate {
  info: RecipeInfo;
  inputs: CandidateInput[];
  moneyBack: MoneyBack;
}

interface PlanStyle {
  valuesStock: boolean;
  countsMoneyBack: boolean;
}

interface Priced {
  cost: number;
  recipe: Recipe | null;
}

interface Pricing {
  profession: string;
  canCraft: CraftCheck;
  usesCooldowns: boolean;
  countsAuctionSales: boolean;
  infos: Map<number, RecipeInfo>;
  cache: Map<string, Priced | null>;
}

interface Bundle {
  cost: number;
  stockValue: number;
  moneyBack: number;
  points: number;
  fromStock: CandidateInput[];
  parts: Part[];
  craftedForPoints: number[];
}

export function recipeLevels(recipeId: number): RecipeLevels | null {
  return window.FOREVER_RECIPE_LEVELS[recipeId] || null;
}

export function stepName(recipeId: number, itemId: number | null): string {
  if (itemId !== null && window.FOREVER_CRAFTING_ITEMS[itemId]) {
    return window.FOREVER_CRAFTING_ITEMS[itemId].name;
  }
  return window.FOREVER_RECIPE_NAMES[recipeId] || "Recipe " + recipeId;
}

export function skillRankAt(skill: number): SkillRank {
  for (const rank of SKILL_RANKS) {
    if (skill < rank.to) {
      return rank;
    }
  }
  return SKILL_RANKS[SKILL_RANKS.length - 1];
}

function startsNewStep(step: GuideStep, recipeId: number, skill: number, craftedForPoints: number[]): boolean {
  return step.recipeId !== recipeId || skillRankAt(step.from) !== skillRankAt(skill) || (step.craftedForPoints || []).join() !== craftedForPoints.join();
}

export function recipeColor(levels: RecipeLevels, skill: number): RecipeColor {
  if (skill < levels[1]) {
    return "orange";
  }
  if (skill < levels[2]) {
    return "yellow";
  }
  if (skill < levels[3]) {
    return "green";
  }
  return "grey";
}

export const WORKING_OVERTIME_RANKS = [0, 1, 2, 3, 4, 5];
const WORKING_OVERTIME_CHANCE_PER_RANK = 0.04;

export function workingOvertimeBonus(rank: number | undefined): number {
  return (Number(rank) || 0) * WORKING_OVERTIME_CHANCE_PER_RANK;
}

export function skillUpChance(levels: RecipeLevels, skill: number, chanceBonus: number): number {
  if (skill >= levels[3]) {
    return 0;
  }
  if (skill < levels[1]) {
    return 1;
  }
  return Math.min(1, (levels[3] - skill) / (levels[3] - levels[1]) * (1 + chanceBonus));
}

export function skillAfterCrafts(levels: RecipeLevels, from: number, crafts: number, chanceBonus: number): number {
  let skill = from;
  for (let craft = 0; craft < crafts; craft += 1) {
    skill += skillUpChance(levels, Math.floor(skill), chanceBonus);
  }
  return skill;
}

function chanceOf(info: RecipeInfo, skill: number): number {
  return skillUpChance(info.levels, skill, info.chanceBonus);
}

export function professionRecipes(profession: string): Recipe[] {
  return window.FOREVER_RECIPES.filter(function isOfProfession(recipe) {
    return recipe.profession === profession && recipeLevels(recipe.id) !== null;
  });
}

export type CraftCheck = (recipe: Recipe) => boolean;
export type StepCraftCheck = (recipe: Recipe, step: GuideStep) => boolean;

export interface TrainingCosts {
  recipes: Record<string, number>;
  ranks: Record<string, Record<string, number>>;
  notFromTrainers?: number[];
}

const NO_TRAINING_COSTS: TrainingCosts = { recipes: {}, ranks: {} };

function trainingCosts(): TrainingCosts {
  return window.FOREVER_TRAINING_COSTS || NO_TRAINING_COSTS;
}

function trainerFee(recipeId: number): number {
  return trainingCosts().recipes[recipeId] || 0;
}

export function rankTrainingCost(profession: string, rankName: string): number {
  return (trainingCosts().ranks[profession] || {})[rankName] || 0;
}

export function needsRankTraining(rank: SkillRank, planFrom: number): boolean {
  return rank !== SKILL_RANKS[0] && planFrom <= rank.from;
}

function rankFeesFor(profession: string, from: number, to: number): number {
  let total = 0;
  for (const rank of SKILL_RANKS) {
    if (needsRankTraining(rank, from) && rank.from < to) {
      total += rankTrainingCost(profession, rank.name);
    }
  }
  return total;
}

function hasTrainerFee(recipe: Recipe): boolean {
  return trainingCosts().recipes[recipe.id] !== undefined;
}

function comesWithProfession(recipe: Recipe): boolean {
  const levels = recipeLevels(recipe.id);
  return levels !== null && levels[0] <= 1;
}

export function patternOf(recipe: Recipe): number | null {
  if (hasTrainerFee(recipe) || !recipe.teachingItemId) {
    return null;
  }
  return recipe.teachingItemId;
}

function isNotFromTrainers(recipe: Recipe): boolean {
  return (trainingCosts().notFromTrainers || []).indexOf(recipe.id) !== -1;
}

export function isTaughtByTrainer(recipe: Recipe): boolean {
  if (hasTrainerFee(recipe)) {
    return true;
  }
  if (recipe.teachingItemId) {
    return false;
  }
  return comesWithProfession(recipe) || !isNotFromTrainers(recipe);
}

export function learnCost(recipe: Recipe, supply: Supply): number | null {
  const pattern = patternOf(recipe);
  if (pattern !== null) {
    const offer = buyOneOffer(pattern, supply);
    if (offer === null) {
      return null;
    }
    return offer.price;
  }
  if (isTaughtByTrainer(recipe)) {
    return trainerFee(recipe.id);
  }
  return null;
}

function learnCostUnlessSkipped(recipe: Recipe, skippedRecipeIds: number[], supply: Supply): number | null {
  if (skippedRecipeIds.indexOf(recipe.id) !== -1) {
    return null;
  }
  return learnCost(recipe, supply);
}

function recipeInfos(profession: string, knownRecipeIds: number[], chanceBonus: number, skippedRecipeIds: number[], learnedAnyway: number[], supply: Supply): Map<number, RecipeInfo> {
  const infos = new Map<number, RecipeInfo>();
  for (const recipe of professionRecipes(profession)) {
    infos.set(recipe.id, { recipe: recipe, levels: recipeLevels(recipe.id) as RecipeLevels, learnCost: learnCostUnlessSkipped(recipe, skippedRecipeIds, supply), isKnown: knownRecipeIds.indexOf(recipe.id) !== -1, isLearnedAnyway: learnedAnyway.indexOf(recipe.id) !== -1, chanceBonus: chanceBonus });
  }
  return infos;
}

function isLearnedBy(info: RecipeInfo | undefined, skill: number): boolean {
  return info === undefined || info.isKnown || (info.learnCost !== null && info.levels[0] <= skill);
}

function isOnAnUnusedCooldown(pricing: Pricing, recipe: Recipe): boolean {
  return Boolean(recipe.cooldown) && !pricing.usesCooldowns;
}

function canCraftAt(pricing: Pricing, recipe: Recipe, skill: number): boolean {
  if (isOnAnUnusedCooldown(pricing, recipe) || !pricing.canCraft(recipe)) {
    return false;
  }
  return recipe.profession !== pricing.profession || isLearnedBy(pricing.infos.get(recipe.id), skill);
}

function craftedPrice(pricing: Pricing, recipe: Recipe, skill: number, path: number[], supply: Supply): number | null {
  let total = 0;
  for (const reagent of recipe.reagents) {
    const reagentPrice = priceAt(pricing, reagent[0], skill, path, supply);
    if (reagentPrice === null) {
      return null;
    }
    total += reagentPrice.cost * reagent[1];
  }
  return total / recipe.quantity;
}

function priceAt(pricing: Pricing, itemId: number, skill: number, path: number[], supply: Supply): Priced | null {
  const key = itemId + ":" + skill;
  const isOnPath = path.indexOf(itemId) !== -1;
  if (!isOnPath && pricing.cache.has(key)) {
    return pricing.cache.get(key) || null;
  }
  const offer = buyOffer(itemId, supply);
  let best: Priced | null = null;
  if (offer !== null) {
    best = { cost: offer.price, recipe: null };
  }
  const recipe = cheapestRecipeFor(itemId, supply);
  if (recipe !== null && !isOnPath && path.length < MAX_RECIPE_DEPTH && canCraftAt(pricing, recipe, skill)) {
    const crafted = craftedPrice(pricing, recipe, skill, path.concat([itemId]), supply);
    if (crafted !== null && (best === null || crafted < best.cost)) {
      best = { cost: crafted, recipe: recipe };
    }
  }
  if (path.length === 0) {
    pricing.cache.set(key, best);
  }
  return best;
}

function addRecipeParts(pricing: Pricing, recipe: Recipe, quantity: number, skill: number, path: number[], parts: Part[], supply: Supply): void {
  const perCraft = quantity / recipe.quantity;
  const info = pricing.infos.get(recipe.id);
  if (info !== undefined && recipe.profession === pricing.profession) {
    parts.push({ info: info, perCraft: perCraft });
  }
  for (const reagent of recipe.reagents) {
    addParts(pricing, reagent[0], reagent[1] * perCraft, skill, path, parts, supply);
  }
}

function addParts(pricing: Pricing, itemId: number, quantity: number, skill: number, path: number[], parts: Part[], supply: Supply): void {
  const price = priceAt(pricing, itemId, skill, path, supply);
  if (price !== null && price.recipe !== null) {
    addRecipeParts(pricing, price.recipe, quantity, skill, path.concat([itemId]), parts, supply);
  }
}

function ownCraftOf(pricing: Pricing, itemId: number, quantity: number, skill: number, supply: Supply): OwnCraft | null {
  const recipe = cheapestRecipeFor(itemId, supply);
  if (recipe === null || recipe.profession !== pricing.profession || !pricing.infos.has(recipe.id) || !canCraftAt(pricing, recipe, skill)) {
    return null;
  }
  const unitCost = craftedPrice(pricing, recipe, skill, [itemId], supply);
  if (unitCost === null) {
    return null;
  }
  const parts: Part[] = [];
  addRecipeParts(pricing, recipe, quantity, skill, [itemId], parts, supply);
  return { unitCost: unitCost, parts: parts };
}

function candidateFor(pricing: Pricing, info: RecipeInfo, from: number, supply: Supply): Candidate | null {
  if (isOnAnUnusedCooldown(pricing, info.recipe) || (!info.isKnown && info.learnCost === null)) {
    return null;
  }
  const skill = Math.max(info.levels[0], from);
  const inputs: CandidateInput[] = [];
  for (const reagent of info.recipe.reagents) {
    const price = priceAt(pricing, reagent[0], skill, [], supply);
    if (price === null) {
      return null;
    }
    const parts: Part[] = [];
    addParts(pricing, reagent[0], reagent[1], skill, [], parts, supply);
    let ownCraft: OwnCraft | null = null;
    if (price.recipe === null) {
      ownCraft = ownCraftOf(pricing, reagent[0], reagent[1], skill, supply);
    }
    inputs.push({ itemId: reagent[0], quantity: reagent[1], unitCost: price.cost, parts: parts, ownCraft: ownCraft });
  }
  return { info: info, inputs: inputs, moneyBack: moneyBackOf(info.recipe.itemId, supply, pricing.countsAuctionSales) };
}

function candidatesFor(pricing: Pricing, from: number, supply: Supply): Candidate[] {
  const candidates: Candidate[] = [];
  pricing.infos.forEach(function addCandidate(info) {
    const candidate = candidateFor(pricing, info, from, supply);
    if (candidate !== null) {
      candidates.push(candidate);
    }
  });
  return candidates;
}

export function toolCategory(categoryId: number): ToolCategory {
  return window.FOREVER_TOOLS.categories[categoryId];
}

export function toolCategoryOfItem(itemId: number): number | undefined {
  return window.FOREVER_TOOLS.items[itemId];
}

export function isToolItem(itemId: number): boolean {
  return toolCategoryOfItem(itemId) !== undefined;
}

function toolCovers(have: number, need: number): boolean {
  const owned = toolCategory(have);
  const wanted = toolCategory(need);
  return owned.type === wanted.type && (owned.mask & wanted.mask) === wanted.mask;
}

function missingTools(recipe: Recipe, obtained: number[]): number[] {
  return (recipe.tools || []).filter(function isMissing(need) {
    return !obtained.some(function covers(have) {
      return toolCovers(have, need);
    });
  });
}

function toolCost(categoryId: number, supply: Supply): number | null {
  const itemId = toolCategory(categoryId).itemId;
  if (itemId === null) {
    return null;
  }
  return marketCost(itemId, supply);
}

function missingToolsCost(recipe: Recipe, obtained: number[], supply: Supply): number | null {
  let total = 0;
  for (const need of missingTools(recipe, obtained)) {
    const price = toolCost(need, supply);
    if (price === null) {
      return null;
    }
    total += price;
  }
  return total;
}

function isNew(info: RecipeInfo, learned: Set<number>): boolean {
  return !info.isKnown && !learned.has(info.recipe.id);
}

function pointsFrom(parts: Part[], skill: number): number {
  let points = 0;
  for (const part of parts) {
    points += part.perCraft * chanceOf(part.info, skill);
  }
  return points;
}

function craftForPointsWherePaysOff(bundle: Bundle, inputs: CandidateInput[], skill: number): void {
  for (const input of inputs) {
    if (input.ownCraft === null) {
      continue;
    }
    const cost = bundle.cost + (input.ownCraft.unitCost - input.unitCost) * input.quantity;
    const points = bundle.points + pointsFrom(input.ownCraft.parts, skill);
    if ((cost + bundle.stockValue - bundle.moneyBack) / points < (bundle.cost + bundle.stockValue - bundle.moneyBack) / bundle.points) {
      bundle.cost = cost;
      bundle.points = points;
      bundle.parts.push(...input.ownCraft.parts);
      bundle.craftedForPoints.push(input.itemId);
    }
  }
}

function countedMoneyBack(candidate: Candidate, style: PlanStyle, made: Map<number, number>): number {
  const itemId = candidate.info.recipe.itemId;
  if (!style.countsMoneyBack || itemId === null) {
    return 0;
  }
  let each = candidate.moneyBack.each;
  if ((made.get(itemId) || 0) >= candidate.moneyBack.sellable) {
    each = candidate.moneyBack.fallback;
  }
  return each * candidate.info.recipe.quantity;
}

function bundleOf(candidate: Candidate, skill: number, made: Map<number, number>, style: PlanStyle): Bundle {
  const chance = chanceOf(candidate.info, skill);
  const bundle: Bundle = { cost: 0, stockValue: 0, moneyBack: countedMoneyBack(candidate, style, made), points: chance, fromStock: [], parts: [], craftedForPoints: [] };
  const bought: CandidateInput[] = [];
  for (const input of candidate.inputs) {
    if (chance > 0 && (made.get(input.itemId) || 0) >= input.quantity / chance) {
      bundle.fromStock.push(input);
      if (style.valuesStock) {
        bundle.stockValue += input.unitCost * input.quantity;
      }
      continue;
    }
    bought.push(input);
    bundle.cost += input.unitCost * input.quantity;
    bundle.points += pointsFrom(input.parts, skill);
    bundle.parts.push(...input.parts);
  }
  craftForPointsWherePaysOff(bundle, bought, skill);
  return bundle;
}

function newLessons(candidate: Candidate, bundle: Bundle, learned: Set<number>): RecipeInfo[] {
  const infos: RecipeInfo[] = [];
  if (isNew(candidate.info, learned)) {
    infos.push(candidate.info);
  }
  for (const part of bundle.parts) {
    if (isNew(part.info, learned) && infos.indexOf(part.info) === -1) {
      infos.push(part.info);
    }
  }
  return infos;
}

function averageBundleCost(candidate: Candidate, skill: number, made: Map<number, number>, style: PlanStyle, first: Bundle, points: number): number {
  let total = (first.cost + first.stockValue - first.moneyBack) / first.points;
  let counted = 1;
  for (let next = skill + 1; next < skill + points; next += 1) {
    if (chanceOf(candidate.info, next) <= 0) {
      break;
    }
    const bundle = bundleOf(candidate, next, made, style);
    total += (bundle.cost + bundle.stockValue - bundle.moneyBack) / bundle.points;
    counted += 1;
  }
  return total / counted;
}

function costPerPoint(candidate: Candidate, skill: number, learned: Set<number>, obtained: number[], made: Map<number, number>, style: PlanStyle, points: number, supply: Supply): number | null {
  if (isNew(candidate.info, learned) && candidate.info.levels[0] > skill) {
    return null;
  }
  const tools = missingToolsCost(candidate.info.recipe, obtained, supply);
  if (chanceOf(candidate.info, skill) <= 0 || tools === null) {
    return null;
  }
  const bundle = bundleOf(candidate, skill, made, style);
  let oneOff = tools;
  for (const info of newLessons(candidate, bundle, learned)) {
    if (!info.isLearnedAnyway) {
      oneOff += info.learnCost || 0;
    }
  }
  return averageBundleCost(candidate, skill, made, style, bundle, points) + oneOff / Math.max(1, candidate.info.levels[2] - skill);
}

function bestCandidate(candidates: Candidate[], skill: number, learned: Set<number>, obtained: number[], made: Map<number, number>, style: PlanStyle, current: Candidate | null, supply: Supply): Candidate | null {
  let best: Candidate | null = null;
  let bestCost = Infinity;
  for (const candidate of candidates) {
    const cost = costPerPoint(candidate, skill, learned, obtained, made, style, LOOKAHEAD_POINTS, supply);
    if (cost !== null && cost < bestCost) {
      best = candidate;
      bestCost = cost;
    }
  }
  if (best === null) {
    return null;
  }
  if (current !== null && best !== current) {
    const currentCost = costPerPoint(current, skill, learned, obtained, made, style, 1, supply);
    const bestCostNow = costPerPoint(best, skill, learned, obtained, made, style, 1, supply);
    if (currentCost !== null && bestCostNow !== null && currentCost * (1 - SWITCH_SAVING) <= bestCostNow) {
      return current;
    }
  }
  return best;
}

export interface MaterialPricing {
  unitCost: (itemId: number) => number;
  isCrafted: (itemId: number) => boolean;
}

export function sumMaterials(steps: GuideStep[], pricing: MaterialPricing): GuideMaterial[] {
  const materials = new Map<number, GuideMaterial>();
  for (const step of steps) {
    for (const reagent of step.reagents) {
      const material = materials.get(reagent[0]) || { itemId: reagent[0], quantity: 0, cost: 0, craft: pricing.isCrafted(reagent[0]) };
      material.quantity += reagent[1] * step.crafts;
      material.cost += pricing.unitCost(reagent[0]) * reagent[1] * step.crafts;
      materials.set(reagent[0], material);
    }
  }
  return Array.from(materials.values()).sort(compareByCost);
}

function guidePricing(pricing: Pricing, from: number, supply: Supply): MaterialPricing {
  function unitCost(itemId: number): number {
    const price = priceAt(pricing, itemId, from, [], supply);
    if (price === null) {
      return 0;
    }
    return price.cost;
  }
  function isCrafted(itemId: number): boolean {
    const price = priceAt(pricing, itemId, from, [], supply);
    return price !== null && price.recipe !== null;
  }
  return { unitCost: unitCost, isCrafted: isCrafted };
}

function finishStep(step: GuideStep, expectedCrafts: number, expectedCost: number): GuideStep {
  step.crafts = Math.ceil(expectedCrafts - 0.0001);
  const materials = Math.round(expectedCost * step.crafts / expectedCrafts);
  step.unitCost = materials / step.crafts;
  step.cost = materials + (step.toolCost || 0);
  return step;
}

const WHOLE_TOLERANCE = 0.0001;

function leftoverPoints(expectedCrafts: number, bundle: Bundle | null): number {
  if (bundle === null || bundle.points < 2 - WHOLE_TOLERANCE) {
    return 0;
  }
  const whole = Math.floor(expectedCrafts + WHOLE_TOLERANCE);
  const points = (expectedCrafts - whole) * bundle.points;
  const rounded = Math.round(points);
  if (whole < 1 || rounded < 1 || Math.abs(points - rounded) > WHOLE_TOLERANCE || Math.abs(bundle.points - Math.round(bundle.points)) > WHOLE_TOLERANCE) {
    return 0;
  }
  return rounded;
}

function isOrangeFor(info: RecipeInfo, from: number, points: number): boolean {
  for (let skill = from; skill < from + points; skill += 1) {
    if (chanceOf(info, skill) < 1) {
      return false;
    }
  }
  return true;
}

function isPartOf(info: RecipeInfo, bundle: Bundle | null): boolean {
  if (bundle === null || info.recipe.itemId === null) {
    return false;
  }
  return bundle.parts.some(function sameRecipe(part) {
    return part.info.recipe.id === info.recipe.id;
  });
}

interface LoneCraft {
  candidate: Candidate;
  bundle: Bundle;
}

function cheapestLoneCraft(candidates: Candidate[], skill: number, points: number, learned: Set<number>, obtained: number[], made: Map<number, number>, style: PlanStyle): LoneCraft | null {
  let best: LoneCraft | null = null;
  for (const candidate of candidates) {
    const info = candidate.info;
    if (isNew(info, learned) || missingTools(info.recipe, obtained).length > 0 || !isOrangeFor(info, skill, points)) {
      continue;
    }
    const bundle = bundleOf(candidate, skill, made, style);
    if (bundle.points !== 1 || bundle.craftedForPoints.length > 0) {
      continue;
    }
    if (best === null || bundle.cost < best.bundle.cost) {
      best = { candidate: candidate, bundle: bundle };
    }
  }
  return best;
}

function lessonFor(info: RecipeInfo, skill: number): GuideLesson {
  return { recipeId: info.recipe.id, itemId: info.recipe.itemId, learnAt: Math.max(skill, info.levels[0]), teachingItemId: patternOf(info.recipe), cost: info.learnCost || 0 };
}

function toolRecipe(pricing: Pricing, categoryId: number, supply: Supply): RecipeInfo | null {
  const itemId = toolCategory(categoryId).itemId;
  if (itemId === null || !isCheaperToCraft(itemId, supply)) {
    return null;
  }
  let found: RecipeInfo | null = null;
  pricing.infos.forEach(function check(info) {
    if (info.recipe.itemId === itemId) {
      found = info;
    }
  });
  return found;
}

function compareByCost(first: GuideMaterial, second: GuideMaterial): number {
  return second.cost - first.cost;
}

function useBundle(candidate: Candidate, bundle: Bundle, made: Map<number, number>): void {
  const crafts = 1 / bundle.points;
  for (const input of bundle.fromStock) {
    made.set(input.itemId, (made.get(input.itemId) || 0) - input.quantity * crafts);
  }
  const itemId = candidate.info.recipe.itemId;
  if (itemId !== null) {
    made.set(itemId, (made.get(itemId) || 0) + candidate.info.recipe.quantity * crafts);
  }
}

function lessonRecipeId(lesson: GuideLesson): number {
  return lesson.recipeId;
}

function hasCost(lesson: GuideLesson): boolean {
  return lesson.cost > 0;
}

function isPattern(lesson: GuideLesson): boolean {
  return lesson.teachingItemId !== null;
}

const PLAN_STYLES: PlanStyle[] = [
  { valuesStock: false, countsMoneyBack: false },
  { valuesStock: true, countsMoneyBack: false },
  { valuesStock: false, countsMoneyBack: true },
  { valuesStock: true, countsMoneyBack: true }
];

export function netCost(guide: Guide): number {
  return guide.total - (guide.moneyBack || 0);
}

function cheaperGuide(first: Guide, second: Guide): Guide {
  if (netCost(second) < netCost(first)) {
    return second;
  }
  return first;
}

function guidesCountingLessons(profession: string, from: number, to: number, options: GuideOptions, style: PlanStyle, supply: Supply): Guide[] {
  const first = planGuide(profession, from, to, options, [], style, supply);
  const paidLessons = first.lessons.filter(hasCost);
  if (paidLessons.length === 0) {
    return [first];
  }
  return [planGuide(profession, from, to, options, paidLessons.map(lessonRecipeId), style, supply), first];
}

function lowestSpend(guides: Guide[]): number {
  let lowest = Infinity;
  for (const guide of guides) {
    lowest = Math.min(lowest, guide.total);
  }
  return lowest;
}

function reachOf(guide: Guide): number {
  if (guide.stuckAt === null) {
    return guide.to;
  }
  return guide.stuckAt;
}

function furthestReaching(guides: Guide[]): Guide[] {
  let furthest = 0;
  for (const guide of guides) {
    furthest = Math.max(furthest, reachOf(guide));
  }
  return guides.filter(function reachesFurthest(guide) {
    return reachOf(guide) === furthest;
  });
}

function chosenGuide(guides: Guide[], countsAuctionSales: boolean): Guide {
  const reaching = furthestReaching(guides);
  let spendLimit = Infinity;
  if (!countsAuctionSales) {
    spendLimit = lowestSpend(reaching) * (1 + EASY_SPEND_MARGIN);
  }
  let best: Guide | null = null;
  for (const guide of reaching) {
    if (guide.total > spendLimit) {
      continue;
    }
    if (best === null) {
      best = guide;
    } else {
      best = cheaperGuide(best, guide);
    }
  }
  return best as Guide;
}

function guideVariants(profession: string, from: number, to: number, options: GuideOptions, supply: Supply): Guide[] {
  const guides: Guide[] = [];
  for (const style of PLAN_STYLES) {
    guides.push(...guidesCountingLessons(profession, from, to, options, style, supply));
  }
  return guides;
}

export function buildGuide(profession: string, from: number, to: number, options: GuideOptions, supply: Supply): Guide {
  return chosenGuide(guideVariants(profession, from, to, options, supply), Boolean(options.countsAuctionSales));
}

interface PatternTrial {
  profession: string;
  from: number;
  to: number;
  options: GuideOptions;
  supply: Supply;
  variantsByLeftOut: Map<string, Guide[]>;
}

function byNumber(first: number, second: number): number {
  return first - second;
}

function variantsLeavingOut(trial: PatternTrial, leftOut: number[]): Guide[] {
  const key = leftOut.slice().sort(byNumber).join(",");
  let variants = trial.variantsByLeftOut.get(key);
  if (variants === undefined) {
    variants = guideVariants(trial.profession, trial.from, trial.to, Object.assign({}, trial.options, { leftOutRecipeIds: leftOut }), trial.supply);
    trial.variantsByLeftOut.set(key, variants);
  }
  return variants;
}

function triedGuides(trial: PatternTrial): Guide[] {
  const guides: Guide[] = [];
  trial.variantsByLeftOut.forEach(function addVariants(variants) {
    guides.push(...variants);
  });
  return guides;
}

function patternIds(guide: Guide): number[] {
  return guide.lessons.filter(isPattern).map(lessonRecipeId);
}

function patternsWorthLeavingOut(trial: PatternTrial, guide: Guide): number[] {
  const countsAuctionSales = Boolean(trial.options.countsAuctionSales);
  return patternIds(guide).filter(function paysToLeaveOut(recipeId) {
    const without = variantsLeavingOut(trial, [recipeId]);
    return chosenGuide([guide].concat(without), countsAuctionSales) !== guide;
  });
}

function tryWithoutEachPattern(trial: PatternTrial, guide: Guide): void {
  const leftOut = guide.leftOutRecipeIds || [];
  for (const recipeId of patternIds(guide)) {
    variantsLeavingOut(trial, leftOut.concat([recipeId]));
  }
}

function skipCostsOf(trial: PatternTrial, guide: Guide): GuideSkipCost[] {
  const leftOut = guide.leftOutRecipeIds || [];
  const countsAuctionSales = Boolean(trial.options.countsAuctionSales);
  return patternIds(guide).map(function skipCostOf(recipeId) {
    const without = chosenGuide(variantsLeavingOut(trial, leftOut.concat([recipeId])), countsAuctionSales);
    const skipCost: GuideSkipCost = { recipeId: recipeId, extra: Math.round(netCost(without) - netCost(guide)), stuckAt: without.stuckAt };
    if (skipCost.extra < 0 && without.stuckAt === null && chosenGuide([guide, without], countsAuctionSales) === guide) {
      skipCost.spendsMore = Math.round(without.total - guide.total);
    }
    return skipCost;
  });
}

export function buildGuideCheckingPatterns(profession: string, from: number, to: number, options: GuideOptions, supply: Supply): Guide {
  const trial: PatternTrial = { profession: profession, from: from, to: to, options: options, supply: supply, variantsByLeftOut: new Map() };
  const countsAuctionSales = Boolean(options.countsAuctionSales);
  const first = chosenGuide(variantsLeavingOut(trial, []), countsAuctionSales);
  const worthLeavingOut = patternsWorthLeavingOut(trial, first);
  if (worthLeavingOut.length > 1) {
    variantsLeavingOut(trial, worthLeavingOut);
  }
  let best = chosenGuide(triedGuides(trial), countsAuctionSales);
  for (let round = 0; round < MORE_PATTERN_ROUNDS; round += 1) {
    tryWithoutEachPattern(trial, best);
    const next = chosenGuide(triedGuides(trial), countsAuctionSales);
    if (next === best) {
      break;
    }
    best = next;
  }
  best.skipCosts = skipCostsOf(trial, best);
  return best;
}

function leftoverValue(made: Map<number, number>, values: Map<number, MoneyBack>, supply: Supply, sellsOnAuctionHouse: boolean): number {
  let total = 0;
  made.forEach(function addValue(count, itemId) {
    if (count <= 0) {
      return;
    }
    let back = values.get(itemId);
    if (back === undefined) {
      back = moneyBackOf(itemId, supply, sellsOnAuctionHouse);
      values.set(itemId, back);
    }
    total += moneyBackForCount(back, count);
  });
  return total;
}

function unlearnedRecipeIds(options: GuideOptions): number[] {
  return (options.skippedRecipeIds || []).concat(options.leftOutRecipeIds || []);
}

function planGuide(profession: string, from: number, to: number, options: GuideOptions, learnedAnyway: number[], style: PlanStyle, supply: Supply): Guide {
  const pricing: Pricing = { profession: profession, canCraft: options.canCraft, usesCooldowns: Boolean(options.usesCooldowns), countsAuctionSales: Boolean(options.countsAuctionSales), infos: recipeInfos(profession, options.knownRecipeIds, workingOvertimeBonus(options.workingOvertimeRank), unlearnedRecipeIds(options), learnedAnyway, supply), cache: new Map() };
  const candidates = candidatesFor(pricing, from, supply);
  const learned = new Set<number>();
  const obtained = options.ownedTools.slice();
  const made = new Map<number, number>();
  const guide: Guide = { profession: profession, from: from, to: to, steps: [], lessons: [], materials: [], total: 0, stuckAt: null, usesCooldowns: Boolean(options.usesCooldowns), countsAuctionSales: Boolean(options.countsAuctionSales), workingOvertimeRank: Number(options.workingOvertimeRank) || 0, skippedRecipeIds: (options.skippedRecipeIds || []).slice(), leftOutRecipeIds: (options.leftOutRecipeIds || []).slice() };
  let step: GuideStep | null = null;
  let current: Candidate | null = null;
  let lastBundle: Bundle | null = null;
  let expectedCrafts = 0;
  let expectedCost = 0;
  const values = new Map<number, MoneyBack>();
  function pushFinished(finished: GuideStep): void {
    const steps = finishedSteps(finished);
    const back = leftoverValue(made, values, supply, pricing.countsAuctionSales);
    for (const done of steps) {
      done.backSoFar = back;
    }
    guide.steps.push(...steps);
  }
  function finishedSteps(finished: GuideStep): GuideStep[] {
    const leftover = leftoverPoints(expectedCrafts, lastBundle);
    const lone = cheapestLoneCraft(candidates, finished.to - leftover, leftover, learned, obtained, made, style);
    if (leftover === 0 || lone === null) {
      return [finishStep(finished, expectedCrafts, expectedCost)];
    }
    const whole = Math.floor(expectedCrafts + WHOLE_TOLERANCE);
    const pairsCost = expectedCost * whole / expectedCrafts;
    if (isPartOf(lone.candidate.info, lastBundle) && isOrangeFor(lone.candidate.info, finished.from, finished.to - finished.from)) {
      const folded = finishStep(finished, whole, pairsCost);
      folded.extraCrafts = [[lone.candidate.info.recipe.itemId as number, leftover]];
      folded.cost += lone.bundle.cost * leftover;
      return [folded];
    }
    const end = finished.to;
    finished.to = end - leftover;
    const pairs = finishStep(finished, whole, pairsCost);
    const info = lone.candidate.info;
    const single: GuideStep = { recipeId: info.recipe.id, itemId: info.recipe.itemId, from: finished.to, to: end, crafts: 0, unitCost: 0, cost: 0, color: recipeColor(info.levels, finished.to), colorTo: recipeColor(info.levels, end - 1), reagents: info.recipe.reagents, makes: info.recipe.quantity, craftedForPoints: [] };
    return [pairs, finishStep(single, leftover, lone.bundle.cost * leftover)];
  }
  for (let skill = from; skill < to; skill += 1) {
    const candidate = bestCandidate(candidates, skill, learned, obtained, made, style, current, supply);
    current = candidate;
    if (candidate === null) {
      guide.stuckAt = skill;
      break;
    }
    const bundle = bundleOf(candidate, skill, made, style);
    for (const info of newLessons(candidate, bundle, learned)) {
      learned.add(info.recipe.id);
      guide.lessons.push(lessonFor(info, skill));
    }
    const recipe = candidate.info.recipe;
    const newTools = missingTools(recipe, obtained);
    if (step === null || startsNewStep(step, recipe.id, skill, bundle.craftedForPoints) || newTools.length > 0) {
      if (step !== null) {
        pushFinished(step);
      }
      step = { recipeId: recipe.id, itemId: recipe.itemId, from: skill, to: skill, crafts: 0, unitCost: 0, cost: 0, color: recipeColor(candidate.info.levels, skill), reagents: recipe.reagents, makes: recipe.quantity, craftedForPoints: bundle.craftedForPoints };
      expectedCrafts = 0;
      expectedCost = 0;
    }
    if (newTools.length > 0) {
      step.tools = newTools;
      step.toolCost = missingToolsCost(recipe, obtained, supply) || 0;
      for (const categoryId of newTools) {
        obtained.push(categoryId);
        const recipeForTool = toolRecipe(pricing, categoryId, supply);
        if (recipeForTool !== null && isNew(recipeForTool, learned)) {
          learned.add(recipeForTool.recipe.id);
          guide.lessons.push(lessonFor(recipeForTool, skill));
        }
      }
    }
    expectedCrafts += 1 / bundle.points;
    expectedCost += bundle.cost / bundle.points;
    lastBundle = bundle;
    useBundle(candidate, bundle, made);
    step.colorTo = recipeColor(candidate.info.levels, skill);
    step.to = skill + 1;
  }
  if (step !== null) {
    pushFinished(step);
  }
  guide.moneyBack = leftoverValue(made, values, supply, pricing.countsAuctionSales);
  for (const finished of guide.steps) {
    guide.total += finished.cost;
  }
  for (const lesson of guide.lessons) {
    guide.total += lesson.cost;
  }
  guide.total += rankFeesFor(profession, from, to);
  guide.materials = sumMaterials(guide.steps, guidePricing(pricing, from, supply));
  return guide;
}

export const COMPARED_SKILLS = [150, 225, 300];

function costUpTo(guide: Guide, skill: number): number {
  let total = 0;
  let back = 0;
  for (const step of guide.steps) {
    if (step.to <= skill) {
      total += step.cost;
      back = step.backSoFar || 0;
    }
  }
  total -= back;
  for (const lesson of guide.lessons) {
    if (lesson.learnAt < skill) {
      total += lesson.cost;
    }
  }
  return total;
}

export function levelingCosts(profession: string, canCraft: CraftCheck, usesCooldowns: boolean, workingOvertimeRank: number, countsAuctionSales: boolean, supply: Supply): (number | null)[] {
  const guide = buildGuide(profession, 1, COMPARED_SKILLS[COMPARED_SKILLS.length - 1], { knownRecipeIds: [], canCraft: canCraft, ownedTools: [], usesCooldowns: usesCooldowns, workingOvertimeRank: workingOvertimeRank, countsAuctionSales: countsAuctionSales }, supply);
  return COMPARED_SKILLS.map(function costTo(skill) {
    if (guide.stuckAt !== null && guide.stuckAt < skill) {
      return null;
    }
    return costUpTo(guide, skill);
  });
}

function stepEntries(step: GuideStep): CraftingEntry[] {
  const entries: CraftingEntry[] = step.reagents.map(function entryOf(reagent) {
    return { itemId: reagent[0], quantity: reagent[1] * step.crafts };
  });
  for (const categoryId of step.tools || []) {
    const itemId = toolCategory(categoryId).itemId;
    if (itemId !== null) {
      entries.push({ itemId: itemId, quantity: 1 });
    }
  }
  for (const extra of step.extraCrafts || []) {
    entries.push({ itemId: extra[0], quantity: extra[1], forSkill: true });
  }
  return entries;
}

export function stepCraftCheck(profession: string, knownRecipeIds: number[], canCraft: CraftCheck, usesCooldowns: boolean, skippedRecipeIds: number[], supply: Supply): StepCraftCheck {
  const pricing: Pricing = { profession: profession, canCraft: canCraft, usesCooldowns: usesCooldowns, countsAuctionSales: false, infos: recipeInfos(profession, knownRecipeIds, 0, skippedRecipeIds, [], supply), cache: new Map() };
  return function canCraftInStep(recipe: Recipe, step: GuideStep): boolean {
    return canCraftAt(pricing, recipe, step.from);
  };
}

function keepProducts(pool: StockPool, step: GuideStep, position: number): void {
  if (step.itemId === null || step.makes === undefined) {
    return;
  }
  const holdings = pool.get(step.itemId) || [];
  holdings.push({ character: MADE_EARLIER, place: String(position), count: step.crafts * step.makes });
  pool.set(step.itemId, holdings);
}

function addMadeForStep(pool: StockPool, made: MadeForStep[], position: number): void {
  for (const entry of made) {
    if (entry.position === position) {
      const holdings = pool.get(entry.itemId) || [];
      holdings.push({ character: MADE_EARLIER, place: TICKED_PREP, count: entry.count, usedFirst: true });
      pool.set(entry.itemId, holdings);
    }
  }
}

function isMadeForStep(made: MadeForStep[], position: number, itemId: number): boolean {
  return made.some(function matches(entry) {
    return entry.position === position && entry.itemId === itemId;
  });
}

function isTickedPrep(holding: Holding): boolean {
  return holding.place === TICKED_PREP && holding.character === MADE_EARLIER;
}

function isNotTickedPrep(holding: Holding): boolean {
  return !isTickedPrep(holding);
}

function dropMadeForStep(pool: StockPool, made: MadeForStep[], position: number): void {
  for (const entry of made) {
    if (entry.position === position) {
      pool.set(entry.itemId, (pool.get(entry.itemId) || []).filter(isNotTickedPrep));
    }
  }
}

export function tickedPrepCount(node: PlanNode): number {
  let count = 0;
  for (const holding of node.taken) {
    if (isTickedPrep(holding)) {
      count += holding.count;
    }
  }
  return count;
}

function spareCount(node: PlanNode): number {
  if (node.recipe === null || node.craftCount === 0) {
    return 0;
  }
  return node.craftCount * node.recipe.quantity - (node.quantity - node.ownUsed);
}

function keepSpareParts(pool: StockPool, plans: Plan[], position: number): void {
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      const spare = spareCount(node);
      if (spare > 0) {
        const holdings = pool.get(node.itemId) || [];
        holdings.push({ character: MADE_EARLIER, place: String(position), count: spare });
        pool.set(node.itemId, holdings);
      }
    }
  }
}

function planSteps(steps: GuideStep[], overrides: Record<string, PlanMode>[], options: PlanOptions, made: MadeForStep[], supply: Supply): Plan[][] {
  const pool = createStockPool(options.crafterName, options.ignoredCharacters, supply);
  return steps.map(function planned(step, position) {
    addMadeForStep(pool, made, position);
    const plans = planEntries(stepEntries(step), pool, overrides[position], options, supply);
    dropMadeForStep(pool, made, position);
    keepProducts(pool, step, position);
    keepSpareParts(pool, plans, position);
    return plans;
  });
}

function buyInstead(planned: Plan[][], steps: GuideStep[], canCraft: StepCraftCheck, overrides: Record<string, PlanMode>[], supply: Supply): boolean {
  let hasChanged = false;
  planned.forEach(function check(plans, position) {
    for (const plan of plans) {
      for (const node of collectNodes(plan.root, [])) {
        if (node.recipe !== null && !canCraft(node.recipe, steps[position]) && !overrides[position][node.itemId] && buyOffer(node.itemId, supply) !== null) {
          overrides[position][node.itemId] = "buy";
          hasChanged = true;
        }
      }
    }
  });
  return hasChanged;
}

export function planStepMaterials(steps: GuideStep[], canCraft: StepCraftCheck, options: PlanOptions, made: MadeForStep[], supply: Supply): Plan[][] {
  const overrides = steps.map(function craftedForPoints(step, position): Record<string, PlanMode> {
    const modes: Record<string, PlanMode> = {};
    const forSkill = (step.craftedForPoints || []).concat((step.extraCrafts || []).map(function itemOf(extra) {
      return extra[0];
    }));
    for (const itemId of forSkill) {
      if (!isMadeForStep(made, position, itemId)) {
        modes[itemId] = "craft";
      }
    }
    return modes;
  });
  let planned = planSteps(steps, overrides, options, made, supply);
  for (let round = 0; round < MAX_RECIPE_DEPTH; round += 1) {
    if (!buyInstead(planned, steps, canCraft, overrides, supply)) {
      break;
    }
    planned = planSteps(steps, overrides, options, made, supply);
  }
  return planned;
}
