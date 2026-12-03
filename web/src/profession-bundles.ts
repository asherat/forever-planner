import type { Supply } from "./crafting-plan.ts";
import { chanceOf } from "./profession-candidates.ts";
import type { Candidate, CandidateInput, Part, RecipeInfo } from "./profession-candidates.ts";
import { missingTools, missingToolsCost } from "./profession-tools.ts";

const SWITCH_SAVING = 0.1;
const LOOKAHEAD_POINTS = 5;

export interface PlanStyle {
  valuesStock: boolean;
  countsMoneyBack: boolean;
}

export interface Bundle {
  cost: number;
  stockValue: number;
  moneyBack: number;
  points: number;
  fromStock: CandidateInput[];
  parts: Part[];
  craftedForPoints: number[];
}

export function isNew(info: RecipeInfo, learned: Set<number>): boolean {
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

export function bundleOf(candidate: Candidate, skill: number, made: Map<number, number>, style: PlanStyle): Bundle {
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

export function newLessons(candidate: Candidate, bundle: Bundle, learned: Set<number>): RecipeInfo[] {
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

export function bestCandidate(candidates: Candidate[], skill: number, learned: Set<number>, obtained: number[], made: Map<number, number>, style: PlanStyle, current: Candidate | null, supply: Supply): Candidate | null {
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

export const WHOLE_TOLERANCE = 0.0001;

export function leftoverPoints(expectedCrafts: number, bundle: Bundle | null): number {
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

export function isOrangeFor(info: RecipeInfo, from: number, points: number): boolean {
  for (let skill = from; skill < from + points; skill += 1) {
    if (chanceOf(info, skill) < 1) {
      return false;
    }
  }
  return true;
}

export function isPartOf(info: RecipeInfo, bundle: Bundle | null): boolean {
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

export function cheapestLoneCraft(candidates: Candidate[], skill: number, points: number, learned: Set<number>, obtained: number[], made: Map<number, number>, style: PlanStyle): LoneCraft | null {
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

export function useBundle(candidate: Candidate, bundle: Bundle, made: Map<number, number>): void {
  const crafts = 1 / bundle.points;
  for (const input of bundle.fromStock) {
    made.set(input.itemId, (made.get(input.itemId) || 0) - input.quantity * crafts);
  }
  const itemId = candidate.info.recipe.itemId;
  if (itemId !== null) {
    made.set(itemId, (made.get(itemId) || 0) + candidate.info.recipe.quantity * crafts);
  }
}
