import { MADE_EARLIER, SKILL_RANKS, TICKED_PREP, isToolItem, needsRankTraining, rankTrainingCost, planStepMaterials, professionRecipes, recipeLevels, skillAfterCrafts, skillRankAt, stepCraftCheck, tickedPrepCount, workingOvertimeBonus } from "./profession-guide.ts";
import type { CraftCheck, GuideLesson, GuideStep, MadeForStep, SkillRank } from "./profession-guide.ts";
import { aggregatePlans, buyOffer, buyOneOffer, cheapestRecipeFor, collectNodes, stackSize } from "./crafting-plan.ts";
import type { CrafterLookup, Offer, Plan, PlanNode, Recipe, ShoppingLine, Supply, TakingLine } from "./crafting-plan.ts";
import type { MaterialSource, PrepTick, SavedGuide } from "./types.ts";
import { moneyBackOf } from "./money-back.ts";
import type { MoneyBack } from "./money-back.ts";

export interface CrafterContext {
  name: string;
  skill: number | null;
  knownRecipeIds: number[];
  canCraft: CraftCheck;
  crafterElsewhere: CrafterLookup;
  ignoredCharacters: string[];
  inventoryAt?: number;
}

export interface PrepPart {
  itemId: number;
  recipe: Recipe;
  count: number;
  from: number;
  to: number;
  ticked: boolean;
  tick: PrepTick;
}

export interface CraftRun {
  itemId: number;
  crafts: number;
  made: number;
}

export interface CraftedItem {
  crafts: number;
  made: number;
  uses: Map<string, number>;
}

export interface CraftCount {
  itemId: number;
  count: number;
}

export interface KeptFor {
  step: GuideStep;
  count: number;
  spareItemId: number | null;
}

export interface Cooldowns {
  crafts: number;
  waiting: number;
  longest: number;
}

export interface StepPart {
  kept: KeptFor[];
  used: CraftCount[];
  cooldowns: Cooldowns;
}

export interface StepMoneyBack {
  count: number;
  total: number;
  back: MoneyBack;
}

export interface PlannedStep {
  index: number;
  indexes: number[];
  step: GuideStep;
  from: number;
  done: boolean;
  prep: PrepPart[];
  firstCrafts: CraftRun[];
  parts: StepPart[];
  plans: Plan[];
  moneyBack: StepMoneyBack | null;
}

export interface MaterialNode {
  node: PlanNode;
  group: string;
  madeAbove: boolean;
  children: MaterialNode[];
}

export interface MaterialOption {
  source: MaterialSource;
  crafter: string | null;
  cost: number;
  chosen: boolean;
  recommended: boolean;
}

export interface CountedItem {
  count: number;
  parts: Record<string, number>;
}

export interface CharacterTally {
  name: string;
  receives: Map<string, CountedItem>;
  crafts: Map<string, CraftedItem>;
  sends: Map<string, Map<string, CountedItem>>;
  bank: Map<string, CountedItem>;
  bags: Map<string, CountedItem>;
}

export interface AltCraft {
  crafter: string;
  itemId: number;
  crafts: number;
  made: number;
  buys: Record<string, number>;
}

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

interface CraftedComponent {
  itemId: number;
  recipe: Recipe;
  count: number;
  givesSkill: boolean;
  ticked: boolean;
}

export function recipeById(profession: string, recipeId: number): Recipe | null {
  for (const recipe of professionRecipes(profession)) {
    if (recipe.id === recipeId) {
      return recipe;
    }
  }
  return null;
}

function isStepDone(saved: SavedGuide, step: GuideStep, index: number, skill: number | null): boolean {
  if (saved.doneSteps.indexOf(index) !== -1) {
    return true;
  }
  return skill !== null && skill >= step.to;
}

export function skippedRecipesOf(saved: SavedGuide | null): number[] {
  if (saved === null || !saved.guide.skippedRecipeIds) {
    return [];
  }
  return saved.guide.skippedRecipeIds;
}

function unlearnedRecipesOf(saved: SavedGuide): number[] {
  return skippedRecipesOf(saved).concat(saved.guide.leftOutRecipeIds || []);
}

export function toggledPrepTicks(ticks: PrepTick[], tick: PrepTick): PrepTick[] {
  function isOtherTick(other: PrepTick): boolean {
    return other.step !== tick.step || other.itemId !== tick.itemId;
  }
  const others = ticks.filter(isOtherTick);
  if (others.length === ticks.length) {
    return ticks.concat([tick]);
  }
  return others;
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

function craftedComponents(plans: Plan[], profession: string): CraftedComponent[] {
  const components = new Map<number, CraftedComponent>();
  for (const plan of plans) {
    const isForATool = isToolItem(plan.entry.itemId);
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

function isAfterInventory(tickedAt: number | undefined, inventoryAt: number): boolean {
  if (inventoryAt <= 0) {
    return true;
  }
  return tickedAt !== undefined && tickedAt > inventoryAt;
}

function madeCount(tick: PrepTick, inventoryAt: number): number {
  if (isAfterInventory(tick.at, inventoryAt)) {
    return tick.count;
  }
  return 0;
}

function madeForSteps(saved: SavedGuide, stepsPlanned: PlannedStep[], inventoryAt: number): MadeForStep[] {
  const made: MadeForStep[] = [];
  stepsPlanned.forEach(function ticksOf(planned, position) {
    for (const tick of prepTicksOf(saved, planned.index)) {
      made.push({ position: position, itemId: tick.itemId, count: madeCount(tick, inventoryAt) });
    }
  });
  return made;
}

function isTickedSinceInventory(saved: SavedGuide, planned: PlannedStep, context: CrafterContext): boolean {
  const reached = context.skill !== null && context.skill >= planned.step.to;
  return planned.done && !reached && saved.doneSteps.indexOf(planned.index) !== -1 && isAfterInventory((saved.doneStepsAt || {})[String(planned.index)], context.inventoryAt || 0);
}

function skillAfterComponent(component: CraftedComponent, from: number, step: GuideStep, chanceBonus: number): number {
  const levels = recipeLevels(component.recipe.id);
  if (!component.givesSkill || levels === null) {
    return from;
  }
  return Math.min(step.to - 1, Math.round(skillAfterCrafts(levels, from, component.count, chanceBonus)));
}

function splitOffComponents(planned: PlannedStep, components: CraftedComponent[], chanceBonus: number, context: CrafterContext): void {
  let skill = planned.step.from;
  for (const component of components) {
    const reached = skillAfterComponent(component, skill, planned.step, chanceBonus);
    if (reached > skill) {
      planned.prep.push({ itemId: component.itemId, recipe: component.recipe, count: component.count, from: skill, to: reached, ticked: component.ticked, tick: { step: planned.index, itemId: component.itemId, recipeId: component.recipe.id, count: component.count } });
      skill = reached;
      continue;
    }
    if (!component.ticked && context.crafterElsewhere(component.recipe) === null) {
      planned.firstCrafts.push({ itemId: component.itemId, crafts: component.count, made: component.count * component.recipe.quantity });
    }
  }
  planned.from = skill;
}

function stepCooldowns(profession: string, step: GuideStep, plans: Plan[]): Cooldowns {
  const cooldowns: Cooldowns = { crafts: 0, waiting: 0, longest: 0 };
  const recipe = recipeById(profession, step.recipeId);
  if (recipe !== null && recipe.cooldown) {
    cooldowns.crafts += step.crafts;
    cooldowns.waiting += recipe.cooldown * step.crafts;
    cooldowns.longest = recipe.cooldown;
  }
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      if (node.recipe !== null && node.recipe.cooldown && node.craftCount > 0) {
        cooldowns.crafts += node.craftCount;
        cooldowns.waiting += node.recipe.cooldown * node.craftCount;
        cooldowns.longest = Math.max(cooldowns.longest, node.recipe.cooldown);
      }
    }
  }
  return cooldowns;
}

function addCount(counts: CraftCount[], itemId: number, count: number): void {
  for (const entry of counts) {
    if (entry.itemId === itemId) {
      entry.count += count;
      return;
    }
  }
  counts.push({ itemId: itemId, count: count });
}

function spareItemOf(producer: PlannedStep, itemId: number): number | null {
  if (producer.step.itemId === itemId) {
    return null;
  }
  return itemId;
}

function noteKeptProducts(stepsPlanned: PlannedStep[], consumer: PlannedStep, plans: Plan[]): void {
  const kept = new Map<PlannedStep, Map<number, number>>();
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      for (const taken of node.taken) {
        if (taken.character === MADE_EARLIER && taken.place !== TICKED_PREP) {
          const producer = stepsPlanned[Number(taken.place)];
          addCount(consumer.parts[0].used, node.itemId, taken.count);
          const counts = kept.get(producer) || new Map<number, number>();
          counts.set(node.itemId, (counts.get(node.itemId) || 0) + taken.count);
          kept.set(producer, counts);
        }
      }
    }
  }
  kept.forEach(function noteOn(counts, producer) {
    counts.forEach(function noteItem(count, itemId) {
      producer.parts[0].kept.push({ step: consumer.step, count: count, spareItemId: spareItemOf(producer, itemId) });
    });
  });
}

function unplannedStep(saved: SavedGuide, step: GuideStep, index: number, skill: number | null): PlannedStep {
  return {
    index: index,
    indexes: [index],
    step: step,
    from: step.from,
    done: isStepDone(saved, step, index, skill),
    prep: [],
    firstCrafts: [],
    parts: [{ kept: [], used: [], cooldowns: stepCooldowns(saved.guide.profession, step, []) }],
    plans: [],
    moneyBack: null
  };
}

export function planSteps(saved: SavedGuide, context: CrafterContext, supply: Supply): PlannedStep[] {
  const profession = saved.guide.profession;
  const steps = saved.guide.steps.map(function stepOf(step, index) {
    return unplannedStep(saved, step, index, context.skill);
  });
  const stepsPlanned = steps.filter(function isPlanned(entry) {
    return !entry.done || isTickedSinceInventory(saved, entry, context);
  });
  const craftCheck = stepCraftCheck(profession, context.knownRecipeIds, context.canCraft, Boolean(saved.guide.usesCooldowns), unlearnedRecipesOf(saved), supply);
  const planned = planStepMaterials(stepsPlanned.map(function guideStepOf(entry) {
    return entry.step;
  }), craftCheck, { crafterName: context.name, crafters: context.crafterElsewhere, restChoices: saved.materialChoices || {}, ignoredCharacters: context.ignoredCharacters }, madeForSteps(saved, stepsPlanned, context.inventoryAt || 0), supply);
  const chanceBonus = workingOvertimeBonus(saved.guide.workingOvertimeRank);
  stepsPlanned.forEach(function attach(entry, position) {
    if (entry.done) {
      return;
    }
    splitOffComponents(entry, tickedComponents(saved, entry.index).concat(craftedComponents(planned[position], profession)), chanceBonus, context);
    entry.parts[0].cooldowns = stepCooldowns(profession, entry.step, planned[position]);
    noteKeptProducts(stepsPlanned, entry, planned[position]);
    entry.plans = planned[position];
  });
  return steps;
}

function keptKey(entry: KeptFor): string {
  return [entry.step.recipeId, entry.step.from, entry.step.to, entry.spareItemId].join(":");
}

function addedKept(kept: KeptFor[], entry: KeptFor): KeptFor[] {
  const same = kept.findIndex(function isSameTarget(other) {
    return keptKey(other) === keptKey(entry);
  });
  if (same === -1) {
    return kept.concat([Object.assign({}, entry)]);
  }
  kept[same] = Object.assign({}, kept[same], { count: kept[same].count + entry.count });
  return kept;
}

function addedCount(counts: CraftCount[], entry: CraftCount): CraftCount[] {
  const same = counts.findIndex(function isSameItem(other) {
    return other.itemId === entry.itemId;
  });
  if (same === -1) {
    return counts.concat([Object.assign({}, entry)]);
  }
  counts[same] = { itemId: entry.itemId, count: counts[same].count + entry.count };
  return counts;
}

function addedPart(total: StepPart, part: StepPart): StepPart {
  return {
    kept: part.kept.reduce(addedKept, total.kept),
    used: part.used.reduce(addedCount, total.used),
    cooldowns: { crafts: total.cooldowns.crafts + part.cooldowns.crafts, waiting: total.cooldowns.waiting + part.cooldowns.waiting, longest: Math.max(total.cooldowns.longest, part.cooldowns.longest) }
  };
}

export function combinedPart(parts: StepPart[]): StepPart {
  return parts.reduce(addedPart, { kept: [], used: [], cooldowns: { crafts: 0, waiting: 0, longest: 0 } });
}

function continuesSameCraft(planned: PlannedStep, next: PlannedStep): boolean {
  return planned.step.recipeId === next.step.recipeId && planned.done === next.done && next.prep.length === 0 && next.firstCrafts.length === 0;
}

function mergedMoneyBack(first: StepMoneyBack | null, second: StepMoneyBack | null): StepMoneyBack | null {
  if (first === null) {
    return second;
  }
  if (second === null) {
    return first;
  }
  return { count: first.count + second.count, total: first.total + second.total, back: first.back };
}

function mergedStep(planned: PlannedStep, next: PlannedStep): PlannedStep {
  const step = Object.assign({}, planned.step, { to: next.step.to, crafts: planned.step.crafts + next.step.crafts, cost: planned.step.cost + next.step.cost });
  return Object.assign({}, planned, { step: step, indexes: planned.indexes.concat(next.indexes), parts: planned.parts.concat(next.parts), plans: planned.plans.concat(next.plans), moneyBack: mergedMoneyBack(planned.moneyBack, next.moneyBack) });
}

export function mergeSameCraftSteps(steps: PlannedStep[]): PlannedStep[] {
  const merged: PlannedStep[] = [];
  for (const planned of steps) {
    const last = merged[merged.length - 1];
    if (last !== undefined && continuesSameCraft(last, planned)) {
      merged[merged.length - 1] = mergedStep(last, planned);
    } else {
      merged.push(planned);
    }
  }
  return merged;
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

function materialNode(node: PlanNode, madeAbove: number[]): MaterialNode {
  const isAbove = isMadeAbove(node, madeAbove);
  const children: MaterialNode[] = [];
  if (!isAbove && node.craftCount > 0) {
    for (const child of node.children) {
      children.push(materialNode(child, []));
    }
  }
  return { node: node, group: nodeGroup(node, madeAbove), madeAbove: isAbove, children: children };
}

function materialNodes(nodes: PlanNode[], madeAbove: number[]): MaterialNode[] {
  return combinedNodes(nodes, madeAbove).map(function nodeOf(node) {
    return materialNode(node, madeAbove);
  });
}

function prepItemIds(planned: PlannedStep): number[] {
  return planned.prep.map(function itemOf(part) {
    return part.itemId;
  });
}

function isForTheRecipe(plan: Plan): boolean {
  return !plan.entry.forSkill;
}

export function stepMaterials(planned: PlannedStep): MaterialNode[] {
  return materialNodes(planned.plans.filter(isForTheRecipe).map(function rootOf(plan) {
    return plan.root;
  }), prepItemIds(planned));
}

export function prepMaterials(planned: PlannedStep, itemId: number): MaterialNode[] {
  const children: PlanNode[] = [];
  for (const plan of planned.plans) {
    for (const node of collectNodes(plan.root, [])) {
      if (node.itemId === itemId && node.craftCount > 0) {
        children.push(...node.children);
      }
    }
  }
  return materialNodes(children, []);
}

export function craftedHere(node: PlanNode): number {
  return Math.min(madeBy(node), Math.max(0, node.quantity - node.ownUsed));
}

export function madeAboveCount(node: PlanNode): number {
  return craftedHere(node) + tickedPrepCount(node);
}

export function isCraftedInThisPlan(node: PlanNode, profession: string): boolean {
  return node.craftCount > 0 && node.recipe !== null && node.recipe.profession === profession;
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

function recommendedSource(node: PlanNode, supply: Supply): MaterialSource {
  if (node.recommended === "craft") {
    return "craft";
  }
  const offer = buyOffer(node.itemId, supply);
  if (offer !== null && offer.where === "vendor") {
    return "vendor";
  }
  return "ah";
}

interface SourceCandidate {
  source: MaterialSource;
  crafter: string | null;
  total: number;
}

function sourceCandidates(node: PlanNode, context: CrafterContext, profession: string, supply: Supply): SourceCandidate[] {
  const candidates: SourceCandidate[] = [];
  if (node.vendorTotal !== null) {
    candidates.push({ source: "vendor", crafter: null, total: node.vendorTotal });
  } else if (node.auctionTotal !== null) {
    candidates.push({ source: "ah", crafter: null, total: node.auctionTotal });
  }
  const recipe = node.recipe || cheapestRecipeFor(node.itemId, supply);
  if (recipe !== null && recipe.profession !== profession && node.craftTotal !== null && context.canCraft(recipe)) {
    candidates.push({ source: "craft", crafter: context.crafterElsewhere(recipe), total: node.craftTotal });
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

export function materialOptions(node: PlanNode, context: CrafterContext, profession: string, supply: Supply): MaterialOption[] {
  const remaining = node.quantity - node.ownUsed;
  const candidates = sourceCandidates(node, context, profession, supply);
  if (remaining <= 0 || candidates.length === 0 || isCraftedInThisPlan(node, profession)) {
    return [];
  }
  let recommended = recommendedSource(node, supply);
  if (!candidates.some(function offersRecommended(candidate) { return candidate.source === recommended; })) {
    recommended = cheapestCandidate(candidates);
  }
  const chosen = chosenSource(node);
  return candidates.map(function optionOf(candidate): MaterialOption {
    return { source: candidate.source, crafter: candidate.crafter, cost: Math.round(candidate.total * remaining / node.quantity), chosen: candidate.source === chosen, recommended: candidate.source === recommended };
  });
}

function addCounted(items: Map<string, CountedItem>, key: string, count: number, part: string): void {
  const item = items.get(key) || { count: 0, parts: {} };
  item.count += count;
  item.parts[part] = (item.parts[part] || 0) + count;
  items.set(key, item);
}

function tallyOf(tallies: Map<string, CharacterTally>, name: string): CharacterTally {
  const known = tallies.get(name);
  if (known !== undefined) {
    return known;
  }
  const tally: CharacterTally = { name: name, receives: new Map(), crafts: new Map(), sends: new Map(), bank: new Map(), bags: new Map() };
  tallies.set(name, tally);
  return tally;
}

function addSend(tallies: Map<string, CharacterTally>, sender: string, recipient: string, itemId: number, count: number, part: string): void {
  const tally = tallyOf(tallies, sender);
  const items = tally.sends.get(recipient) || new Map<string, CountedItem>();
  addCounted(items, String(itemId), count, part);
  tally.sends.set(recipient, items);
}

function tallyTaken(tallies: Map<string, CharacterTally>, node: PlanNode, ownName: string): void {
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

function madeBy(node: PlanNode): number {
  if (node.recipe === null) {
    return node.craftCount;
  }
  return node.craftCount * node.recipe.quantity;
}

function isCraftedByAlt(node: PlanNode, ownName: string): boolean {
  return node.crafter !== null && node.crafter !== ownName && node.craftCount > 0;
}

function tallyCraftedItems(tallies: Map<string, CharacterTally>, node: PlanNode, parent: PlanNode | null, ownName: string): void {
  for (const child of node.children) {
    tallyCraftedItems(tallies, child, node, ownName);
  }
  if (node.crafter === null || !isCraftedByAlt(node, ownName)) {
    return;
  }
  const crafts = tallyOf(tallies, node.crafter).crafts;
  const item = crafts.get(String(node.itemId)) || { crafts: 0, made: 0, uses: new Map<string, number>() };
  const made = madeBy(node);
  let use = "";
  if (parent !== null && parent.crafter === node.crafter && parent.craftCount > 0) {
    use = String(parent.itemId);
  }
  item.crafts += node.craftCount;
  item.made += made;
  item.uses.set(use, (item.uses.get(use) || 0) + made);
  crafts.set(String(node.itemId), item);
}

function tallyCraft(tallies: Map<string, CharacterTally>, node: PlanNode, ownName: string): void {
  if (node.crafter === null || !isCraftedByAlt(node, ownName)) {
    return;
  }
  const consumer = node.stockOwner || ownName;
  if (consumer !== node.crafter) {
    addSend(tallies, node.crafter, consumer, node.itemId, node.quantity - node.ownUsed, "crafted");
  }
}

function characterTallies(plans: Plan[], ownName: string, shopping: ShoppingLine[]): CharacterTally[] {
  const tallies = new Map<string, CharacterTally>();
  tallyOf(tallies, ownName);
  for (const plan of plans) {
    for (const node of collectNodes(plan.root, [])) {
      tallyTaken(tallies, node, ownName);
      tallyCraft(tallies, node, ownName);
    }
  }
  for (const plan of plans) {
    tallyCraftedItems(tallies, plan.root, null, ownName);
  }
  for (const line of shopping) {
    if (line.buyer !== "") {
      tallyOf(tallies, line.buyer);
    }
  }
  return Array.from(tallies.values());
}

function partsFirst(node: PlanNode, collected: PlanNode[]): PlanNode[] {
  for (const child of node.children) {
    partsFirst(child, collected);
  }
  collected.push(node);
  return collected;
}

function altCraftsOf(plans: Plan[], ownName: string): AltCraft[] {
  const crafts = new Map<string, AltCraft>();
  for (const plan of plans) {
    for (const node of partsFirst(plan.root, [])) {
      if (node.crafter === null || node.crafter === ownName || node.craftCount === 0) {
        continue;
      }
      const key = node.crafter + "|" + node.itemId;
      const craft = crafts.get(key) || { crafter: node.crafter, itemId: node.itemId, crafts: 0, made: 0, buys: {} };
      craft.crafts += node.craftCount;
      craft.made += madeBy(node);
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

const POSTAGE_PER_STACK = 30;
const ATTACHMENTS_PER_MAIL = 12;

export interface Postage {
  stacks: number;
  mails: number;
  cost: number;
}

export function mailPostage(items: Map<string, CountedItem>): Postage {
  let stacks = 0;
  for (const [key, item] of items) {
    stacks += Math.ceil(item.count / stackSize(Number(key)));
  }
  return { stacks: stacks, mails: Math.ceil(stacks / ATTACHMENTS_PER_MAIL), cost: stacks * POSTAGE_PER_STACK };
}

export function summedAltCrafts(lists: AltCraft[][]): AltCraft[] {
  const summed = new Map<string, AltCraft>();
  for (const list of lists) {
    for (const craft of list) {
      const key = craft.crafter + "|" + craft.itemId;
      const known = summed.get(key) || { crafter: craft.crafter, itemId: craft.itemId, crafts: 0, made: 0, buys: {} };
      known.crafts += craft.crafts;
      known.made += craft.made;
      for (const itemId of Object.keys(craft.buys)) {
        known.buys[itemId] = (known.buys[itemId] || 0) + craft.buys[itemId];
      }
      summed.set(key, known);
    }
  }
  return Array.from(summed.values());
}

function addPlaceCounts(total: Record<string, number>, added: Record<string, number>): Record<string, number> {
  const summed = Object.assign({}, total);
  for (const place of Object.keys(added)) {
    summed[place] = (summed[place] || 0) + added[place];
  }
  return summed;
}

export function summedTaking(lists: TakingLine[][]): TakingLine[] {
  const summed = new Map<string, TakingLine>();
  for (const list of lists) {
    for (const line of list) {
      const key = line.character + "|" + line.itemId + "|" + line.recipient;
      const known = summed.get(key);
      if (known === undefined) {
        summed.set(key, line);
      } else {
        summed.set(key, { character: line.character, itemId: line.itemId, places: addPlaceCounts(known.places, line.places), count: known.count + line.count, recipient: line.recipient });
      }
    }
  }
  return Array.from(summed.values());
}

function isFromACharacter(line: TakingLine): boolean {
  return line.character !== MADE_EARLIER;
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

function stepsToday(saved: SavedGuide, context: CrafterContext, supply: Supply): StepToday[] {
  const guide = saved.guide;
  const craftCheck = stepCraftCheck(guide.profession, context.knownRecipeIds, context.canCraft, Boolean(guide.usesCooldowns), unlearnedRecipesOf(saved), supply);
  const options = { crafterName: context.name, crafters: context.crafterElsewhere, restChoices: saved.materialChoices || {}, ignoredCharacters: context.ignoredCharacters };
  const plans = planStepMaterials(guide.steps, craftCheck, options, [], withoutStock(supply));
  const backs = stepMoneyBacks(guide.steps, plans, supply, Boolean(guide.countsAuctionSales));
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

export function remainingNetCost(saved: SavedGuide, context: CrafterContext, supply: Supply, fromSkill: number): number {
  const guide = saved.guide;
  const todays = stepsToday(saved, context, supply);
  let total = 0;
  guide.steps.forEach(function addRemaining(step, index) {
    const share = remainingShare(step, fromSkill);
    if (share === 0) {
      return;
    }
    const today = todays[index];
    let cost = step.cost;
    let back = 0;
    if (today !== undefined && today.cost !== null) {
      cost = today.cost;
    }
    if (today !== undefined && today.moneyBack !== null) {
      back = today.moneyBack.total;
    }
    total += (cost - back) * share;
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

export function planStages(saved: SavedGuide, context: CrafterContext, supply: Supply): PlannedStage[] {
  const guide = saved.guide;
  const steps = pricedToday(planSteps(saved, context, supply), stepsToday(saved, context, supply));
  const stages: PlannedStage[] = [];
  let runningTotal = 0;
  for (const rank of SKILL_RANKS) {
    const stageSteps = steps.filter(function isInRank(planned) {
      return skillRankAt(planned.step.from) === rank;
    });
    const lessons = guide.lessons.filter(function isInRank(lesson) {
      return skillRankAt(lesson.learnAt) === rank;
    }).map(function pricedToday(lesson) {
      return pricedLesson(lesson, supply);
    });
    if (stageSteps.length === 0 && lessons.length === 0) {
      continue;
    }
    let cost = stageSteps.reduce(addStepCost, 0) + lessons.reduce(addLessonCost, 0);
    if (needsRankTraining(rank, guide.from)) {
      cost += rankTrainingCost(guide.profession, rank.name);
    }
    const moneyBack = stageSteps.reduce(addStepMoneyBack, 0);
    runningTotal += cost - moneyBack;
    const plans: Plan[] = [];
    for (const planned of stageSteps) {
      plans.push(...planned.plans);
    }
    const totals = aggregatePlans(plans);
    stages.push({
      rank: rank,
      steps: mergeSameCraftSteps(stageSteps),
      lessons: lessons,
      cost: cost,
      moneyBack: moneyBack,
      salesBack: stageSteps.reduce(addStepSalesBack, 0),
      runningTotal: runningTotal,
      shopping: totals.shopping,
      taking: totals.taking.filter(isFromACharacter),
      altCrafts: altCraftsOf(plans, context.name),
      tallies: characterTallies(plans, context.name, totals.shopping)
    });
  }
  return stages;
}
