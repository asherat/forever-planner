import { MADE_EARLIER, aggregatePlans, buyOneOffer, collectNodes, createStockPool, stockAvailable } from "./crafting-plan.ts";
import type { Offer, Plan, ShoppingLine, Supply, TakingLine } from "./crafting-plan.ts";
import type { SavedGuide } from "./types.ts";
import { moneyBackForCount, moneyBackOf } from "./money-back.ts";
import { isToolItem } from "./profession-tools.ts";
import type { MoneyBack } from "./money-back.ts";
import { SKILL_RANKS, needsRankTraining, rankTrainingCost, skillRankAt } from "./profession-recipes.ts";
import type { SkillRank } from "./profession-recipes.ts";
import type { Guide, GuideLesson, GuideStep } from "./profession-guide.ts";
import { planStepMaterials, stepCraftCheck } from "./profession-step-materials.ts";
import { mergeSameCraftSteps, planSteps, unlearnedRecipesOf } from "./profession-plan.ts";
import type { CrafterContext, PlannedStep, StepMoneyBack } from "./profession-plan.ts";
import { altCraftsOf, characterTallies } from "./profession-tallies.ts";
import type { AltCraft, CharacterTally } from "./profession-tallies.ts";

export interface PlannedLesson extends GuideLesson {
  fromVendor: boolean;
}

export interface PlannedStage {
  rank: SkillRank;
  steps: PlannedStep[];
  lessons: PlannedLesson[];
  cost: number;
  moneyBack: number;
  salesBack: number;
  runningTotal: number;
  shopping: ShoppingLine[];
  taking: TakingLine[];
  altCrafts: AltCraft[];
  tallies: CharacterTally[];
}

function addStepCost(total: number, planned: PlannedStep): number {
  return total + planned.step.cost;
}

function addLessonCost(total: number, lesson: GuideLesson): number {
  return total + lesson.cost;
}

function withoutStock(supply: Supply): Supply {
  return Object.assign({}, supply, { stock: [] });
}

interface StepToday {
  cost: number | null;
  moneyBack: StepMoneyBack | null;
}

function usedLater(plans: Plan[][], producer: number, itemId: number): number {
  let used = 0;
  for (const stepPlans of plans) {
    for (const plan of stepPlans) {
      for (const node of collectNodes(plan.root, [])) {
        for (const taken of node.taken) {
          if (taken.character === MADE_EARLIER && taken.place === String(producer) && node.itemId === itemId) {
            used += taken.count;
          }
        }
      }
    }
  }
  return used;
}

function stepMoneyBacks(steps: GuideStep[], plans: Plan[][], supply: Supply, sellsOnAuctionHouse: boolean): (StepMoneyBack | null)[] {
  const values = new Map<number, MoneyBack>();
  const soldSoFar = new Map<number, number>();
  return steps.map(function backOf(step, index): StepMoneyBack | null {
    if (step.itemId === null) {
      return null;
    }
    const count = Math.max(0, step.crafts * (step.makes || 1) - usedLater(plans, index, step.itemId));
    if (count === 0) {
      return null;
    }
    let back = values.get(step.itemId);
    if (back === undefined) {
      back = moneyBackOf(step.itemId, supply, sellsOnAuctionHouse);
      values.set(step.itemId, back);
    }
    const sold = soldSoFar.get(step.itemId) || 0;
    const atAuction = Math.max(0, Math.min(count, back.sellable - sold));
    soldSoFar.set(step.itemId, sold + atAuction);
    const total = atAuction * back.each + (count - atAuction) * back.fallback;
    if (total <= 0) {
      return null;
    }
    return { count: count, total: total, back: back };
  });
}

function stepMaterialPlans(saved: SavedGuide, context: CrafterContext, supply: Supply, steps: GuideStep[]): Plan[][] {
  const guide = saved.guide;
  const craftCheck = stepCraftCheck(guide.profession, context.knownRecipeIds, context.canCraft, Boolean(guide.usesCooldowns), unlearnedRecipesOf(saved), supply);
  const options = { crafterName: context.name, crafters: context.crafterElsewhere, restChoices: saved.materialChoices || {}, ignoredCharacters: context.ignoredCharacters };
  return planStepMaterials(steps, craftCheck, options, [], supply);
}

function stepsToday(saved: SavedGuide, plans: Plan[][], supply: Supply, steps: GuideStep[]): StepToday[] {
  const backs = stepMoneyBacks(steps, plans, supply, Boolean(saved.guide.countsAuctionSales));
  return plans.map(function todayOf(stepPlans, index): StepToday {
    const totals = aggregatePlans(stepPlans);
    let cost: number | null = totals.total;
    if (totals.missing) {
      cost = null;
    }
    return { cost: cost, moneyBack: backs[index] };
  });
}

function pricedToday(steps: PlannedStep[], todays: StepToday[]): PlannedStep[] {
  return steps.map(function priced(planned) {
    const today = todays[planned.index];
    if (today === undefined) {
      return planned;
    }
    let step = planned.step;
    if (today.cost !== null) {
      step = Object.assign({}, planned.step, { cost: today.cost });
    }
    return Object.assign({}, planned, { step: step, moneyBack: today.moneyBack });
  });
}

function remainingShare(step: GuideStep, fromSkill: number): number {
  if (step.to <= fromSkill) {
    return 0;
  }
  if (step.from >= fromSkill) {
    return 1;
  }
  return (step.to - fromSkill) / (step.to - step.from);
}

function remainingPart(step: GuideStep, fromSkill: number): GuideStep {
  const share = remainingShare(step, fromSkill);
  if (share === 1) {
    return step;
  }
  return Object.assign({}, step, { from: fromSkill, crafts: Math.ceil(step.crafts * share), cost: step.cost * share });
}

function heldTaken(plans: Plan[][]): Map<number, number> {
  const taken = new Map<number, number>();
  for (const stepPlans of plans) {
    for (const plan of stepPlans) {
      for (const node of collectNodes(plan.root, [])) {
        for (const holding of node.taken) {
          if (holding.character !== MADE_EARLIER && !isToolItem(node.itemId)) {
            taken.set(node.itemId, (taken.get(node.itemId) || 0) + holding.count);
          }
        }
      }
    }
  }
  return taken;
}

function heldValueTaken(plans: Plan[][], context: CrafterContext, supply: Supply): number {
  const pool = createStockPool(context.name, context.ignoredCharacters, supply);
  let value = 0;
  heldTaken(plans).forEach(function addValue(count, itemId) {
    const back = moneyBackOf(itemId, supply, true);
    const held = stockAvailable(pool, itemId);
    value += moneyBackForCount(back, held) - moneyBackForCount(back, held - count);
  });
  return value;
}

export function remainingNetCost(saved: SavedGuide, context: CrafterContext, supply: Supply, fromSkill: number): number {
  const guide = saved.guide;
  const remaining = guide.steps.filter(function isLeft(step) {
    return step.to > fromSkill;
  }).map(function partLeft(step) {
    return remainingPart(step, fromSkill);
  });
  const plans = stepMaterialPlans(saved, context, supply, remaining);
  const todays = stepsToday(saved, plans, supply, remaining);
  let total = heldValueTaken(plans, context, supply);
  remaining.forEach(function addRemaining(step, index) {
    const today = todays[index];
    let cost = step.cost;
    let back = 0;
    if (today !== undefined && today.cost !== null) {
      cost = today.cost;
    }
    if (today !== undefined && today.moneyBack !== null) {
      back = today.moneyBack.total;
    }
    total += cost - back;
  });
  for (const lesson of guide.lessons) {
    if (context.knownRecipeIds.indexOf(lesson.recipeId) === -1) {
      total += lessonCostToday(lesson, supply);
    }
  }
  for (const rank of SKILL_RANKS) {
    if (rank.to > fromSkill && rank.from < guide.to && needsRankTraining(rank, fromSkill)) {
      total += rankTrainingCost(guide.profession, rank.name);
    }
  }
  return total;
}

function addStepMoneyBack(total: number, planned: PlannedStep): number {
  if (planned.moneyBack === null) {
    return total;
  }
  return total + planned.moneyBack.total;
}

export function salesPartOf(moneyBack: StepMoneyBack): number {
  return Math.max(0, moneyBack.total - moneyBack.count * moneyBack.back.vendor);
}

function addStepSalesBack(total: number, planned: PlannedStep): number {
  if (planned.moneyBack === null) {
    return total;
  }
  return total + salesPartOf(planned.moneyBack);
}

function lessonOfferToday(lesson: GuideLesson, supply: Supply): Offer | null {
  if (lesson.teachingItemId === null) {
    return null;
  }
  return buyOneOffer(lesson.teachingItemId, supply);
}

export function lessonCostToday(lesson: GuideLesson, supply: Supply): number {
  const offer = lessonOfferToday(lesson, supply);
  if (offer === null) {
    return lesson.cost;
  }
  return offer.price;
}

function pricedLesson(lesson: GuideLesson, supply: Supply): PlannedLesson {
  const offer = lessonOfferToday(lesson, supply);
  if (offer === null) {
    return Object.assign({}, lesson, { fromVendor: false });
  }
  return Object.assign({}, lesson, { cost: offer.price, fromVendor: offer.where === "vendor" });
}

interface StageMoney {
  cost: number;
  moneyBack: number;
  runningTotal: number;
}

function stepsInRank(steps: PlannedStep[], rank: SkillRank): PlannedStep[] {
  return steps.filter(function isInRank(planned) {
    return skillRankAt(planned.step.from) === rank;
  });
}

function lessonsInRank(lessons: GuideLesson[], rank: SkillRank, supply: Supply): PlannedLesson[] {
  return lessons.filter(function isInRank(lesson) {
    return skillRankAt(lesson.learnAt) === rank;
  }).map(function pricedToday(lesson) {
    return pricedLesson(lesson, supply);
  });
}

function stageCost(guide: Guide, rank: SkillRank, stageSteps: PlannedStep[], lessons: PlannedLesson[]): number {
  let cost = stageSteps.reduce(addStepCost, 0) + lessons.reduce(addLessonCost, 0);
  if (needsRankTraining(rank, guide.from)) {
    cost += rankTrainingCost(guide.profession, rank.name);
  }
  return cost;
}

function stagePlans(stageSteps: PlannedStep[]): Plan[] {
  const plans: Plan[] = [];
  for (const planned of stageSteps) {
    plans.push(...planned.plans);
  }
  return plans;
}

function plannedStage(rank: SkillRank, stageSteps: PlannedStep[], lessons: PlannedLesson[], money: StageMoney, crafterName: string): PlannedStage {
  const plans = stagePlans(stageSteps);
  const totals = aggregatePlans(plans);
  return {
    rank: rank,
    steps: mergeSameCraftSteps(stageSteps),
    lessons: lessons,
    cost: money.cost,
    moneyBack: money.moneyBack,
    salesBack: stageSteps.reduce(addStepSalesBack, 0),
    runningTotal: money.runningTotal,
    shopping: totals.shopping,
    taking: totals.taking,
    altCrafts: altCraftsOf(plans, crafterName),
    tallies: characterTallies(plans, crafterName, totals.shopping)
  };
}

export function planStages(saved: SavedGuide, context: CrafterContext, supply: Supply): PlannedStage[] {
  const guide = saved.guide;
  const marketSupply = withoutStock(supply);
  const steps = pricedToday(planSteps(saved, context, supply), stepsToday(saved, stepMaterialPlans(saved, context, marketSupply, guide.steps), marketSupply, guide.steps));
  const stages: PlannedStage[] = [];
  let runningTotal = 0;
  for (const rank of SKILL_RANKS) {
    const stageSteps = stepsInRank(steps, rank);
    const lessons = lessonsInRank(guide.lessons, rank, supply);
    if (stageSteps.length === 0 && lessons.length === 0) {
      continue;
    }
    const cost = stageCost(guide, rank, stageSteps, lessons);
    const moneyBack = stageSteps.reduce(addStepMoneyBack, 0);
    runningTotal += cost - moneyBack;
    stages.push(plannedStage(rank, stageSteps, lessons, { cost: cost, moneyBack: moneyBack, runningTotal: runningTotal }, context.name));
  }
  return stages;
}
