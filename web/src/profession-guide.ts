import { moneyBackForCount, moneyBackOf } from "./money-back.ts";
import type { MoneyBack } from "./money-back.ts";
import { isCheaperToCraft } from "./crafting-plan.ts";
import type { Supply } from "./crafting-plan.ts";
import { patternOf, rankFeesFor, recipeColor, skillRankAt, workingOvertimeBonus } from "./profession-recipes.ts";
import type { CraftCheck, RecipeColor } from "./profession-recipes.ts";
import { toolCategory, missingTools, missingToolsCost } from "./profession-tools.ts";
import { candidatesFor, priceAt, recipeInfos } from "./profession-candidates.ts";
import type { Candidate, Pricing, RecipeInfo } from "./profession-candidates.ts";
import { WHOLE_TOLERANCE, bestCandidate, bundleAt, cheapestLoneCraft, isNew, isOrangeFor, isPartOf, leftoverPoints, newLessons, startProgress, useBundle } from "./profession-bundles.ts";
import type { Bundle, PlanStyle } from "./profession-bundles.ts";

interface PlanBasis {
  pricing: Pricing;
  candidates: Candidate[];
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

export interface GuideSkipCost {
  recipeId: number;
  extra: number;
  stuckAt: number | null;
  spendsMore?: number;
}

const EASY_SPEND_MARGIN = 0.1;

function startsNewStep(step: GuideStep, recipeId: number, skill: number, craftedForPoints: number[]): boolean {
  return step.recipeId !== recipeId || skillRankAt(step.from) !== skillRankAt(skill) || (step.craftedForPoints || []).join() !== craftedForPoints.join();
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

export function lessonRecipeId(lesson: GuideLesson): number {
  return lesson.recipeId;
}

function hasCost(lesson: GuideLesson): boolean {
  return lesson.cost > 0;
}

export function isPattern(lesson: GuideLesson): boolean {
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

function guidesCountingLessons(basis: PlanBasis, from: number, to: number, options: GuideOptions, style: PlanStyle, supply: Supply): Guide[] {
  const first = planGuide(basis, from, to, options, [], style, supply);
  const paidLessons = first.lessons.filter(hasCost);
  if (paidLessons.length === 0) {
    return [first];
  }
  return [planGuide(basis, from, to, options, paidLessons.map(lessonRecipeId), style, supply), first];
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

export function chosenGuide(guides: Guide[], countsAuctionSales: boolean): Guide {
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

function unlearnedRecipeIds(options: GuideOptions): number[] {
  return (options.skippedRecipeIds || []).concat(options.leftOutRecipeIds || []);
}

function planBasis(profession: string, from: number, options: GuideOptions, supply: Supply): PlanBasis {
  const pricing: Pricing = { profession: profession, canCraft: options.canCraft, usesCooldowns: Boolean(options.usesCooldowns), countsAuctionSales: Boolean(options.countsAuctionSales), infos: recipeInfos(profession, options.knownRecipeIds, workingOvertimeBonus(options.workingOvertimeRank), unlearnedRecipeIds(options), supply), cache: new Map() };
  return { pricing: pricing, candidates: candidatesFor(pricing, from, supply) };
}

export function guideVariants(profession: string, from: number, to: number, options: GuideOptions, supply: Supply): Guide[] {
  const basis = planBasis(profession, from, options, supply);
  const guides: Guide[] = [];
  for (const style of PLAN_STYLES) {
    guides.push(...guidesCountingLessons(basis, from, to, options, style, supply));
  }
  return guides;
}

export function buildGuide(profession: string, from: number, to: number, options: GuideOptions, supply: Supply): Guide {
  return chosenGuide(guideVariants(profession, from, to, options, supply), Boolean(options.countsAuctionSales));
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

function planGuide(basis: PlanBasis, from: number, to: number, options: GuideOptions, learnedAnyway: number[], style: PlanStyle, supply: Supply): Guide {
  const pricing = basis.pricing;
  const candidates = basis.candidates;
  const profession = pricing.profession;
  const progress = startProgress(candidates, style, learnedAnyway, options.ownedTools);
  const learned = progress.learned;
  const obtained = progress.obtained;
  const made = progress.made;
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
    const lone = cheapestLoneCraft(candidates, finished.to - leftover, leftover, progress);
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
    const candidate = bestCandidate(candidates, skill, progress, current, supply);
    current = candidate;
    if (candidate === null) {
      guide.stuckAt = skill;
      break;
    }
    const bundle = bundleAt(candidate, skill, progress);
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
    useBundle(candidate, bundle, progress);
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
