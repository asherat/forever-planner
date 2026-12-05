import type { Supply } from "./crafting-plan.ts";
import { moneyBackForCount } from "./money-back.ts";
import type { MoneyBack } from "./money-back.ts";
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

export interface PlanProgress {
  style: PlanStyle;
  learned: Set<number>;
  learnedAnyway: Set<number>;
  obtained: number[];
  made: Map<number, number>;
  held: Map<number, number>;
  heldValues: Map<number, MoneyBack>;
  heldUsed: number;
  bundles: Map<Candidate, Bundle[]>;
  usersOfItem: Map<number, Candidate[]>;
}

export interface HeldStock {
  counts: Map<number, number>;
  values: Map<number, MoneyBack>;
}

function addUser(users: Map<number, Candidate[]>, itemId: number, candidate: Candidate): void {
  const known = users.get(itemId);
  if (known === undefined) {
    users.set(itemId, [candidate]);
  } else if (known.indexOf(candidate) === -1) {
    known.push(candidate);
  }
}

function usersOfItems(candidates: Candidate[]): Map<number, Candidate[]> {
  const users = new Map<number, Candidate[]>();
  for (const candidate of candidates) {
    for (const input of candidate.inputs) {
      addUser(users, input.itemId, candidate);
    }
    const itemId = candidate.info.recipe.itemId;
    if (itemId !== null) {
      addUser(users, itemId, candidate);
    }
  }
  return users;
}

export function startProgress(candidates: Candidate[], style: PlanStyle, learnedAnyway: number[], ownedTools: number[], held: HeldStock): PlanProgress {
  return { style: style, learned: new Set(), learnedAnyway: new Set(learnedAnyway), obtained: ownedTools.slice(), made: new Map(), held: new Map(held.counts), heldValues: held.values, heldUsed: 0, bundles: new Map(), usersOfItem: usersOfItems(candidates) };
}

function heldValue(progress: PlanProgress, itemId: number, count: number): number {
  const back = progress.heldValues.get(itemId);
  if (back === undefined) {
    return 0;
  }
  return moneyBackForCount(back, Math.max(0, count));
}

function heldUnitValue(progress: PlanProgress, itemId: number): number {
  const held = progress.held.get(itemId) || 0;
  return heldValue(progress, itemId, held) - heldValue(progress, itemId, held - 1);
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

function bundleOf(candidate: Candidate, skill: number, progress: PlanProgress): Bundle {
  const made = progress.made;
  const style = progress.style;
  const chance = chanceOf(candidate.info, skill);
  const bundle: Bundle = { cost: 0, stockValue: 0, moneyBack: countedMoneyBack(candidate, style, made), points: chance, fromStock: [], parts: [], craftedForPoints: [] };
  const bought: CandidateInput[] = [];
  for (const input of candidate.inputs) {
    const needed = input.quantity / chance;
    const fromMade = made.get(input.itemId) || 0;
    const madeShare = Math.min(1, Math.max(0, fromMade) / needed);
    const unitValue = heldUnitValue(progress, input.itemId);
    if (chance > 0 && fromMade + (progress.held.get(input.itemId) || 0) >= needed && (madeShare === 1 || unitValue <= input.unitCost)) {
      bundle.fromStock.push(input);
      if (style.valuesStock) {
        bundle.stockValue += input.unitCost * input.quantity * madeShare;
      }
      bundle.stockValue += unitValue * input.quantity * (1 - madeShare);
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

export function bundleAt(candidate: Candidate, skill: number, progress: PlanProgress): Bundle {
  let bySkill = progress.bundles.get(candidate);
  if (bySkill === undefined) {
    bySkill = [];
    progress.bundles.set(candidate, bySkill);
  }
  let bundle = bySkill[skill];
  if (bundle === undefined) {
    bundle = bundleOf(candidate, skill, progress);
    bySkill[skill] = bundle;
  }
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

function heldRunOutCost(bundle: Bundle, chance: number, progress: PlanProgress, pointsAhead: number): number {
  let extra = 0;
  if (progress.held.size === 0) {
    return extra;
  }
  for (const input of bundle.fromStock) {
    const needed = input.quantity / chance * (pointsAhead + 1);
    const made = progress.made.get(input.itemId) || 0;
    const held = progress.held.get(input.itemId) || 0;
    if (held > 0 && made + held < needed) {
      extra += (input.unitCost - heldUnitValue(progress, input.itemId)) * input.quantity;
    }
  }
  return extra;
}

function averageBundleCost(candidate: Candidate, skill: number, progress: PlanProgress, first: Bundle, points: number): number {
  let total = (first.cost + first.stockValue - first.moneyBack) / first.points;
  let counted = 1;
  for (let next = skill + 1; next < skill + points; next += 1) {
    const chance = chanceOf(candidate.info, next);
    if (chance <= 0) {
      break;
    }
    const bundle = bundleAt(candidate, next, progress);
    total += (bundle.cost + heldRunOutCost(bundle, chance, progress, next - skill) + bundle.stockValue - bundle.moneyBack) / bundle.points;
    counted += 1;
  }
  return total / counted;
}

function costPerPoint(candidate: Candidate, skill: number, progress: PlanProgress, points: number, supply: Supply): number | null {
  if (isNew(candidate.info, progress.learned) && candidate.info.levels[0] > skill) {
    return null;
  }
  if (chanceOf(candidate.info, skill) <= 0) {
    return null;
  }
  const tools = missingToolsCost(candidate.info.recipe, progress.obtained, supply);
  if (tools === null) {
    return null;
  }
  const bundle = bundleAt(candidate, skill, progress);
  let oneOff = tools;
  for (const info of newLessons(candidate, bundle, progress.learned)) {
    if (!progress.learnedAnyway.has(info.recipe.id)) {
      oneOff += info.learnCost || 0;
    }
  }
  return averageBundleCost(candidate, skill, progress, bundle, points) + oneOff / Math.max(1, candidate.info.levels[2] - skill);
}

export function bestCandidate(candidates: Candidate[], skill: number, progress: PlanProgress, current: Candidate | null, supply: Supply): Candidate | null {
  let best: Candidate | null = null;
  let bestCost = Infinity;
  for (const candidate of candidates) {
    const cost = costPerPoint(candidate, skill, progress, LOOKAHEAD_POINTS, supply);
    if (cost !== null && cost < bestCost) {
      best = candidate;
      bestCost = cost;
    }
  }
  if (best === null) {
    return null;
  }
  if (current !== null && best !== current) {
    const currentCost = costPerPoint(current, skill, progress, 1, supply);
    const bestCostNow = costPerPoint(best, skill, progress, 1, supply);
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

export function cheapestLoneCraft(candidates: Candidate[], skill: number, points: number, progress: PlanProgress): LoneCraft | null {
  let best: LoneCraft | null = null;
  for (const candidate of candidates) {
    const info = candidate.info;
    if (isNew(info, progress.learned) || missingTools(info.recipe, progress.obtained).length > 0 || !isOrangeFor(info, skill, points)) {
      continue;
    }
    const bundle = bundleAt(candidate, skill, progress);
    if (bundle.points !== 1 || bundle.craftedForPoints.length > 0) {
      continue;
    }
    if (best === null || bundle.cost < best.bundle.cost) {
      best = { candidate: candidate, bundle: bundle };
    }
  }
  return best;
}

function setCount(progress: PlanProgress, counts: Map<number, number>, itemId: number, count: number): void {
  counts.set(itemId, count);
  for (const user of progress.usersOfItem.get(itemId) || []) {
    progress.bundles.delete(user);
  }
}

function setMade(progress: PlanProgress, itemId: number, count: number): void {
  setCount(progress, progress.made, itemId, count);
}

function takeFromStock(progress: PlanProgress, itemId: number, count: number): void {
  const made = Math.max(0, progress.made.get(itemId) || 0);
  const fromMade = Math.min(made, count);
  if (fromMade > 0) {
    setMade(progress, itemId, made - fromMade);
  }
  if (count > fromMade) {
    const held = progress.held.get(itemId) || 0;
    const left = held - (count - fromMade);
    progress.heldUsed += heldValue(progress, itemId, held) - heldValue(progress, itemId, left);
    setCount(progress, progress.held, itemId, left);
  }
}

export function useBundle(candidate: Candidate, bundle: Bundle, progress: PlanProgress): void {
  const made = progress.made;
  const crafts = 1 / bundle.points;
  for (const input of bundle.fromStock) {
    takeFromStock(progress, input.itemId, input.quantity * crafts);
  }
  const itemId = candidate.info.recipe.itemId;
  if (itemId !== null) {
    setMade(progress, itemId, (made.get(itemId) || 0) + candidate.info.recipe.quantity * crafts);
  }
}
