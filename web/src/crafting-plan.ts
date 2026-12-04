import "./legacy.ts";
import type { QuestieDetails } from "./questie.ts";
import type { DisenchantTable, TsmPrices } from "./tsm.ts";
import { isVendorSoldFor, isVendorSoldInBulk, preferredOffer, unitCost, vendorDiscountRate } from "./prices.ts";
import { entriesFor, keyedCache } from "./keyed-cache.ts";

export const MAX_RECIPE_DEPTH = 6;
export const INVENTORY_PLACES: ("bags" | "bank" | "mail")[] = ["bags", "bank", "mail"];

export interface Recipe {
  id: number;
  profession: string;
  itemId: number | null;
  quantity: number;
  reagents: [number, number][];
  teachingItemId?: number;
  tools?: number[];
  cooldown?: number;
}

export interface CraftingEntry {
  itemId: number;
  quantity: number;
  forSkill?: boolean;
}

export interface CraftingList {
  entries: CraftingEntry[];
  overrides: Record<string, PlanMode>;
  useInventory: boolean;
  excludedCharacters: string[];
  scope: string | null;
  sharesMaterials: boolean;
}

export interface Offer {
  price: number;
  where: string;
}

interface InventoryProfession {
  name: string;
  level: number;
  maxLevel: number;
}

export interface InventoryCharacter {
  name: string;
  faction: string;
  ruleset: string;
  bags: Record<string, number>;
  bank: Record<string, number>;
  mail: Record<string, number>;
  money: number;
  professions: InventoryProfession[];
  classKey: string;
}

export interface Inventory {
  characters: Record<string, InventoryCharacter>;
  modifiedAt: number;
}

export interface Supply {
  tsm: TsmPrices | null;
  questie: QuestieDetails | null;
  factionLetter: string;
  barteringRank: number;
  stock: InventoryCharacter[];
  disenchant: DisenchantTable | null;
  hasEnchanter: boolean;
}

export interface Holding {
  character: string;
  place: string;
  count: number;
  usedFirst?: boolean;
}

export interface CraftingItem {
  id: number;
  name: string;
  quality: string;
  icon: number | null;
  vendorPrice: number;
}

export type PlanMode = "own" | "vendor" | "ah" | "craft" | "buy";

export interface PlanNode {
  itemId: number;
  quantity: number;
  available: number;
  mode: PlanMode;
  taken: Holding[];
  ownUsed: number;
  buyQuantity: number;
  buyOffer: Offer | null;
  craftCount: number;
  recipe: Recipe | null;
  children: PlanNode[];
  cost: number;
  missingPrice: boolean;
  canCraft: boolean;
  vendorTotal: number | null;
  auctionTotal: number | null;
  craftTotal: number | null;
  crafter: string | null;
  recommended: PlanMode;
  stockOwner: string | null;
}

export type CrafterLookup = (recipe: Recipe) => string | null;

function noOtherCrafter(): string | null {
  return null;
}

export interface PlanOptions {
  crafterName: string;
  crafters: CrafterLookup;
  restChoices: Record<string, PlanMode>;
  ignoredCharacters: string[];
}

function defaultPlanOptions(crafterName: string): PlanOptions {
  return { crafterName: crafterName, crafters: noOtherCrafter, restChoices: {}, ignoredCharacters: [] };
}

export interface Plan {
  entry: CraftingEntry;
  root: PlanNode;
  readyMadeCost: number | null;
}

export interface ShoppingLine {
  itemId: number;
  quantity: number;
  cost: number;
  offer: Offer | null;
  buyer: string;
}

export interface TakingLine {
  character: string;
  itemId: number;
  places: Record<string, number>;
  count: number;
  recipient: string;
}

export interface PlanTotals {
  shopping: ShoppingLine[];
  taking: TakingLine[];
  professions: string[];
  total: number;
  missing: boolean;
}

type MarketCost = { cost: number; mode: "buy" | "craft" } | null;
export type StockPool = Map<number, Holding[]>;

export function defaultCraftingList(): CraftingList {
  return { entries: [], overrides: {}, useInventory: true, excludedCharacters: [], scope: null, sharesMaterials: true };
}

const marketCache = keyedCache<MarketCost>();
const recipeIndex = keyedCache<Recipe[]>();

function marketEntries(supply: Supply): Map<number, MarketCost> {
  return entriesFor(marketCache, [supply.tsm, supply.questie, supply.factionLetter, supply.barteringRank, window.FOREVER_RECIPES]);
}

export function recipesByItem(): Map<number, Recipe[]> {
  const recipes = window.FOREVER_RECIPES || [];
  const index = entriesFor(recipeIndex, [recipes]);
  if (index.size === 0) {
    for (const recipe of recipes) {
      if (recipe.itemId === null) {
        continue;
      }
      const forItem = index.get(recipe.itemId) || [];
      forItem.push(recipe);
      index.set(recipe.itemId, forItem);
    }
  }
  return index;
}

export function craftingAndPatternItemIds(): number[] {
  const ids = new Set(Object.keys(window.FOREVER_CRAFTING_ITEMS).map(Number));
  for (const recipe of window.FOREVER_RECIPES) {
    if (recipe.teachingItemId) {
      ids.add(recipe.teachingItemId);
    }
  }
  return Array.from(ids);
}

export function craftingItem(itemId: number): CraftingItem {
  const known = window.FOREVER_CRAFTING_ITEMS[itemId];
  if (known) {
    return { id: itemId, name: known.name, quality: known.quality, icon: known.icon, vendorPrice: known.vendorPrice || 0 };
  }
  return { id: itemId, name: nameFromRecipe(itemId) || "Item " + itemId, quality: "COMMON", icon: null, vendorPrice: 0 };
}

function nameFromRecipe(itemId: number): string | null {
  for (const recipe of recipesByItem().get(itemId) || []) {
    const name = (window.FOREVER_RECIPE_NAMES || {})[recipe.id];
    if (name) {
      return name;
    }
  }
  return null;
}

export function stackSize(itemId: number): number {
  return (window.FOREVER_STACK_SIZES || {})[itemId] || 1;
}

export function isBindOnPickup(itemId: number): boolean {
  const known = window.FOREVER_CRAFTING_ITEMS[itemId];
  return Boolean(known && known.bindOnPickup);
}

function discountedVendorOffer(itemId: number, supply: Supply): Offer {
  return { price: craftingItem(itemId).vendorPrice * (1 - vendorDiscountRate(supply.barteringRank)), where: "vendor" };
}

export function vendorOffer(itemId: number, supply: Supply): Offer | null {
  if (craftingItem(itemId).vendorPrice > 0 && isVendorSoldInBulk(supply.questie, itemId, supply.factionLetter)) {
    return discountedVendorOffer(itemId, supply);
  }
  return null;
}

function singleVendorOffer(itemId: number, supply: Supply): Offer | null {
  if (craftingItem(itemId).vendorPrice > 0 && isVendorSoldFor(supply.questie, itemId, supply.factionLetter)) {
    return discountedVendorOffer(itemId, supply);
  }
  return null;
}

function auctionOffer(itemId: number, supply: Supply): Offer | null {
  const auctionPrice = unitCost(supply.tsm, itemId);
  if (auctionPrice !== null && auctionPrice > 0 && !isBindOnPickup(itemId)) {
    return { price: auctionPrice, where: "auction house" };
  }
  return null;
}

export function buyOffer(itemId: number, supply: Supply): Offer | null {
  const vendor = vendorOffer(itemId, supply);
  if (vendor !== null) {
    return vendor;
  }
  return auctionOffer(itemId, supply);
}

export function buyOneOffer(itemId: number, supply: Supply): Offer | null {
  return preferredOffer(singleVendorOffer(itemId, supply), auctionOffer(itemId, supply));
}

function offerForMode(itemId: number, mode: PlanMode, supply: Supply): Offer | null {
  if (mode === "vendor" && vendorOffer(itemId, supply) !== null) {
    return vendorOffer(itemId, supply);
  }
  if (mode === "ah" && auctionOffer(itemId, supply) !== null) {
    return auctionOffer(itemId, supply);
  }
  return buyOffer(itemId, supply);
}

function canStillCraft(itemId: number, depth: number, path: number[]): boolean {
  return depth < MAX_RECIPE_DEPTH && path.indexOf(itemId) === -1;
}

function marketUnitCost(itemId: number, depth: number, path: number[], supply: Supply): MarketCost {
  const known = marketEntries(supply);
  if (canStillCraft(itemId, depth, path) && known.has(itemId)) {
    return known.get(itemId) || null;
  }
  const offer = buyOffer(itemId, supply);
  let best: MarketCost = null;
  if (offer !== null) {
    best = { cost: offer.price, mode: "buy" };
  }
  const recipe = cheapestRecipe(itemId, depth, path, supply);
  if (recipe !== null && (best === null || recipe.unitCost < best.cost)) {
    best = { cost: recipe.unitCost, mode: "craft" };
  }
  if (depth === 0) {
    known.set(itemId, best);
  }
  return best;
}

export function marketCost(itemId: number, supply: Supply): number | null {
  const market = marketUnitCost(itemId, 0, [], supply);
  if (market === null) {
    return null;
  }
  return market.cost;
}

export function isCheaperToCraft(itemId: number, supply: Supply): boolean {
  const market = marketUnitCost(itemId, 0, [], supply);
  return market !== null && market.mode === "craft";
}

export function cheapestRecipeFor(itemId: number, supply: Supply): Recipe | null {
  const cheapest = cheapestRecipe(itemId, 0, [], supply);
  if (cheapest === null) {
    return null;
  }
  return cheapest.recipe;
}

function cheapestRecipe(itemId: number, depth: number, path: number[], supply: Supply): { recipe: Recipe; unitCost: number } | null {
  const recipes = recipesByItem().get(itemId);
  if (!recipes || depth >= MAX_RECIPE_DEPTH || path.indexOf(itemId) !== -1) {
    return null;
  }
  const nextPath = path.concat([itemId]);
  let best: { recipe: Recipe; unitCost: number } | null = null;
  for (const recipe of recipes) {
    let total = 0;
    let complete = true;
    for (const reagent of recipe.reagents) {
      const reagentCost = marketUnitCost(reagent[0], depth + 1, nextPath, supply);
      if (reagentCost === null) {
        complete = false;
        break;
      }
      total += reagentCost.cost * reagent[1];
    }
    if (complete && (best === null || total / recipe.quantity < best.unitCost)) {
      best = { recipe: recipe, unitCost: total / recipe.quantity };
    }
  }
  return best;
}

function anyRecipe(itemId: number, depth: number, path: number[], supply: Supply): Recipe | null {
  const cheapest = cheapestRecipe(itemId, depth, path, supply);
  if (cheapest !== null) {
    return cheapest.recipe;
  }
  const recipes = recipesByItem().get(itemId);
  if (!recipes || depth >= MAX_RECIPE_DEPTH || path.indexOf(itemId) !== -1) {
    return null;
  }
  return recipes[0];
}

function sendersFirst(holdings: Holding[], first: string): Holding[] {
  const totals = new Map<string, number>();
  for (const holding of holdings) {
    totals.set(holding.character, (totals.get(holding.character) || 0) + holding.count);
  }
  function senderRank(holding: Holding): number {
    if (holding.character === first) {
      return Number.MAX_SAFE_INTEGER;
    }
    return totals.get(holding.character) || 0;
  }
  function compareSenders(one: Holding, other: Holding): number {
    return senderRank(other) - senderRank(one);
  }
  return holdings.slice().sort(compareSenders);
}

function isIgnoredCharacter(name: string, crafterName: string, ignoredCharacters: string[]): boolean {
  return name !== crafterName && ignoredCharacters.indexOf(name) !== -1;
}

function canBeMailed(itemId: number, holder: string, crafterName: string): boolean {
  return holder === crafterName || !isBindOnPickup(itemId);
}

export function createStockPool(crafterName: string, ignoredCharacters: string[], supply: Supply): StockPool {
  const pool: StockPool = new Map();
  for (const character of supply.stock) {
    if (isIgnoredCharacter(character.name, crafterName, ignoredCharacters)) {
      continue;
    }
    for (const place of INVENTORY_PLACES) {
      for (const itemId of Object.keys(character[place])) {
        const numericId = Number(itemId);
        if (!canBeMailed(numericId, character.name, crafterName)) {
          continue;
        }
        const holdings = pool.get(numericId) || [];
        holdings.push({ character: character.name, place: place, count: character[place][itemId] });
        pool.set(numericId, holdings);
      }
    }
  }
  for (const [itemId, holdings] of pool) {
    pool.set(itemId, sendersFirst(holdings, crafterName));
  }
  return pool;
}

function stockAvailable(pool: StockPool, itemId: number): number {
  let total = 0;
  for (const holding of pool.get(itemId) || []) {
    total += holding.count;
  }
  return total;
}

function isUsedFirst(holding: Holding): boolean {
  return holding.usedFirst === true;
}

function isNotUsedFirst(holding: Holding): boolean {
  return holding.usedFirst !== true;
}

function takeFromStock(pool: StockPool, itemId: number, quantity: number, owner: string | null): Holding[] {
  const taken: Holding[] = [];
  let remaining = quantity;
  let holdings = pool.get(itemId) || [];
  if (owner !== null) {
    holdings = sendersFirst(holdings, owner);
  }
  holdings = holdings.filter(isUsedFirst).concat(holdings.filter(isNotUsedFirst));
  for (const holding of holdings) {
    if (remaining === 0) {
      break;
    }
    const amount = Math.min(holding.count, remaining);
    if (amount > 0) {
      holding.count -= amount;
      remaining -= amount;
      taken.push({ character: holding.character, place: holding.place, count: amount });
    }
  }
  return taken;
}

function remainderMode(itemId: number, depth: number, path: number[], supply: Supply): PlanMode {
  const market = marketUnitCost(itemId, depth, path, supply);
  if (market !== null) {
    return market.mode;
  }
  if (anyRecipe(itemId, depth, path, supply) !== null) {
    return "craft";
  }
  return "buy";
}

function defaultMode(itemId: number, available: number, depth: number, path: number[], supply: Supply): PlanMode {
  if (available > 0) {
    return "own";
  }
  return remainderMode(itemId, depth, path, supply);
}

function totalFor(offer: Offer | null, quantity: number): number | null {
  if (offer === null) {
    return null;
  }
  return offer.price * quantity;
}

function emptyNode(itemId: number, quantity: number, available: number, mode: PlanMode, canCraft: boolean): PlanNode {
  return {
    itemId: itemId,
    quantity: quantity,
    available: available,
    mode: mode,
    taken: [],
    ownUsed: 0,
    buyQuantity: 0,
    buyOffer: null,
    craftCount: 0,
    recipe: null,
    children: [],
    cost: 0,
    missingPrice: false,
    canCraft: canCraft,
    vendorTotal: null,
    auctionTotal: null,
    craftTotal: null,
    crafter: null,
    recommended: mode,
    stockOwner: null
  };
}

function craftRemainder(node: PlanNode, remaining: number, pool: StockPool, overrides: Record<string, PlanMode>, depth: number, path: number[], options: PlanOptions, supply: Supply): void {
  const recipe = anyRecipe(node.itemId, depth, path, supply) as Recipe;
  node.recipe = recipe;
  node.craftCount = Math.ceil(remaining / recipe.quantity);
  node.crafter = options.crafters(recipe) || node.stockOwner;
  const nextPath = path.concat([node.itemId]);
  for (const reagent of recipe.reagents) {
    const child = planNode(reagent[0], reagent[1] * node.craftCount, pool, overrides, depth + 1, nextPath, options, node.crafter, supply);
    node.children.push(child);
    node.cost += child.cost;
    node.missingPrice = node.missingPrice || child.missingPrice;
  }
}

function isWholeBatchDearerThanBuying(itemId: number, quantity: number, depth: number, path: number[], supply: Supply): boolean {
  const cheapest = cheapestRecipe(itemId, depth, path, supply);
  const offer = buyOffer(itemId, supply);
  if (cheapest === null || offer === null || cheapest.recipe.quantity === 1) {
    return false;
  }
  const batches = Math.ceil(quantity / cheapest.recipe.quantity);
  return offer.price * quantity < cheapest.unitCost * cheapest.recipe.quantity * batches;
}

function followsChoice(itemId: number, overrides: Record<string, PlanMode>, options: PlanOptions, depth: number, path: number[], supply: Supply): boolean {
  const chosen = options.restChoices[itemId];
  if (overrides[itemId] !== undefined || chosen === undefined) {
    return false;
  }
  return chosen !== "craft" || anyRecipe(itemId, depth, path, supply) !== null;
}

function startMode(itemId: number, available: number, overrides: Record<string, PlanMode>, depth: number, path: number[], supply: Supply): PlanMode {
  const mode = overrides[itemId] || defaultMode(itemId, available, depth, path, supply);
  if (mode === "craft" && anyRecipe(itemId, depth, path, supply) === null) {
    return defaultMode(itemId, available, depth, path, supply);
  }
  return mode;
}

function addOfferTotals(node: PlanNode, depth: number, path: number[], supply: Supply): void {
  node.vendorTotal = totalFor(vendorOffer(node.itemId, supply), node.quantity);
  node.auctionTotal = totalFor(auctionOffer(node.itemId, supply), node.quantity);
  const cheapest = cheapestRecipe(node.itemId, depth, path, supply);
  if (cheapest !== null) {
    node.craftTotal = cheapest.unitCost * node.quantity;
  }
}

function takeOwnStock(node: PlanNode, pool: StockPool, owner: string | null): number {
  if (node.mode !== "own" && node.mode !== "buy") {
    return node.quantity;
  }
  node.ownUsed = Math.min(node.available, node.quantity);
  node.taken = takeFromStock(pool, node.itemId, node.ownUsed, owner);
  return node.quantity - node.ownUsed;
}

function restMode(node: PlanNode, isChosen: boolean, options: PlanOptions, depth: number, path: number[], supply: Supply): PlanMode {
  let howToGetRest = node.mode;
  if (node.mode === "own") {
    howToGetRest = remainderMode(node.itemId, depth, path, supply);
  }
  if (isChosen) {
    howToGetRest = options.restChoices[node.itemId];
  }
  return howToGetRest;
}

function buysInsteadOfWholeBatch(node: PlanNode, remaining: number, leftToPlanner: boolean, depth: number, path: number[], supply: Supply): boolean {
  if (!leftToPlanner || !isWholeBatchDearerThanBuying(node.itemId, remaining, depth, path, supply)) {
    return false;
  }
  if (node.mode === "craft") {
    node.mode = "buy";
  }
  return true;
}

function buyRemainder(node: PlanNode, remaining: number, howToGetRest: PlanMode, supply: Supply): void {
  node.buyQuantity = remaining;
  node.buyOffer = offerForMode(node.itemId, howToGetRest, supply);
  if (node.buyOffer === null) {
    node.missingPrice = true;
  } else {
    node.cost = node.buyOffer.price * remaining;
  }
}

function planNode(itemId: number, quantity: number, pool: StockPool, overrides: Record<string, PlanMode>, depth: number, path: number[], options: PlanOptions, owner: string | null, supply: Supply): PlanNode {
  const available = stockAvailable(pool, itemId);
  const mode = startMode(itemId, available, overrides, depth, path, supply);
  const node = emptyNode(itemId, quantity, available, mode, anyRecipe(itemId, depth, path, supply) !== null);
  node.stockOwner = owner;
  node.recommended = remainderMode(itemId, depth, path, supply);
  const isChosen = followsChoice(itemId, overrides, options, depth, path, supply);
  addOfferTotals(node, depth, path, supply);
  const remaining = takeOwnStock(node, pool, owner);
  let howToGetRest = restMode(node, isChosen, options, depth, path, supply);
  if (remaining === 0) {
    return node;
  }
  if (howToGetRest === "craft" && buysInsteadOfWholeBatch(node, remaining, overrides[itemId] === undefined && !isChosen, depth, path, supply)) {
    howToGetRest = "buy";
  }
  if (howToGetRest === "craft") {
    craftRemainder(node, remaining, pool, overrides, depth, path, options, supply);
    return node;
  }
  buyRemainder(node, remaining, howToGetRest, supply);
  return node;
}

function planEntry(entry: CraftingEntry, pool: StockPool, overrides: Record<string, PlanMode>, options: PlanOptions, supply: Supply): Plan {
  const root = planNode(entry.itemId, entry.quantity, pool, overrides, 0, [], options, null, supply);
  return { entry: entry, root: root, readyMadeCost: totalFor(buyOffer(entry.itemId, supply), entry.quantity) };
}

export function planEntries(entries: CraftingEntry[], pool: StockPool, overrides: Record<string, PlanMode>, options: PlanOptions, supply: Supply): Plan[] {
  return entries.map(function planned(entry) {
    return planEntry(entry, pool, overrides, options, supply);
  });
}

export function planList(list: CraftingList, crafterName: string, supply: Supply): Plan[] {
  const options = defaultPlanOptions(crafterName);
  const sharedPool = createStockPool(crafterName, options.ignoredCharacters, supply);
  const plans: Plan[] = [];
  for (const entry of list.entries) {
    let pool = sharedPool;
    if (!list.sharesMaterials) {
      pool = createStockPool(crafterName, options.ignoredCharacters, supply);
    }
    plans.push(planEntry(entry, pool, list.overrides, options, supply));
  }
  return plans;
}

export function collectNodes(node: PlanNode, collected: PlanNode[]): PlanNode[] {
  collected.push(node);
  for (const child of node.children) {
    collectNodes(child, collected);
  }
  return collected;
}

export function aggregatePlans(plans: Plan[]): PlanTotals {
  const shopping = new Map<string, ShoppingLine>();
  const taking = new Map<string, TakingLine>();
  const professions = new Set<string>();
  let total = 0;
  let missing = false;
  for (const plan of plans) {
    total += plan.root.cost;
    missing = missing || plan.root.missingPrice;
    for (const node of collectNodes(plan.root, [])) {
      if (node.buyQuantity > 0) {
        const buyer = node.stockOwner || "";
        const shoppingKey = node.itemId + "|" + buyer;
        const line = shopping.get(shoppingKey) || { itemId: node.itemId, quantity: 0, cost: 0, offer: node.buyOffer, buyer: buyer };
        line.quantity += node.buyQuantity;
        line.cost += node.cost;
        shopping.set(shoppingKey, line);
      }
      for (const taken of node.taken) {
        if (taken.character === node.stockOwner) {
          continue;
        }
        const recipient = node.stockOwner || "";
        const key = taken.character + "|" + node.itemId + "|" + recipient;
        const line = taking.get(key) || { character: taken.character, itemId: node.itemId, places: {}, count: 0, recipient: recipient };
        line.count += taken.count;
        line.places[taken.place] = (line.places[taken.place] || 0) + taken.count;
        taking.set(key, line);
      }
      if (node.recipe !== null) {
        professions.add(node.recipe.profession);
      }
    }
  }
  return { shopping: Array.from(shopping.values()), taking: Array.from(taking.values()), professions: Array.from(professions), total: total, missing: missing };
}
