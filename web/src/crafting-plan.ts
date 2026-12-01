import { markRaw, reactive } from "vue";
import "./legacy.ts";
import type { TsmInventoryCharacter } from "./tsm.ts";
import { isVendorSoldFor, isVendorSoldInBulk, preferredOffer, unitCost, vendorDiscountRate } from "./prices.ts";
import { savedBarteringRank, selectedCharacter, state } from "./state.ts";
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

export interface PriceScope {
  ruleset: string;
  faction: string;
}

export interface InventoryCharacter extends TsmInventoryCharacter {
  account?: string;
}

export interface Inventory {
  characters: Record<string, InventoryCharacter>;
  modifiedAt: number;
  accountCount: number;
}

export interface Holding {
  character: string;
  place: string;
  count: number;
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

export const crafting: { list: CraftingList; recipesByItem: Map<number, Recipe[]> } = reactive({
  list: defaultCraftingList(),
  recipesByItem: markRaw(new Map<number, Recipe[]>())
}) as { list: CraftingList; recipesByItem: Map<number, Recipe[]> };

const marketCache = keyedCache<MarketCost>();

function marketEntries(): Map<number, MarketCost> {
  return entriesFor(marketCache, [state.tsm, state.questie, ownFactionLetter(), savedBarteringRank()]);
}

export function indexRecipes(): void {
  crafting.recipesByItem.clear();
  for (const recipe of window.FOREVER_RECIPES) {
    if (recipe.itemId === null) {
      continue;
    }
    const recipes = crafting.recipesByItem.get(recipe.itemId) || [];
    recipes.push(recipe);
    crafting.recipesByItem.set(recipe.itemId, recipes);
  }
}

export function inventory(): Inventory | null {
  return state.inventory as Inventory | null;
}

export function craftingItem(itemId: number): CraftingItem {
  const known = window.FOREVER_CRAFTING_ITEMS[itemId];
  if (known) {
    return { id: itemId, name: known.name, quality: known.quality, icon: known.icon, vendorPrice: known.vendorPrice || 0 };
  }
  return { id: itemId, name: nameFromRecipe(itemId) || "Item " + itemId, quality: "COMMON", icon: null, vendorPrice: 0 };
}

function nameFromRecipe(itemId: number): string | null {
  for (const recipe of crafting.recipesByItem.get(itemId) || []) {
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

export function scopeKey(ruleset: string, faction: string): string {
  return ruleset + "|" + faction;
}

export function availableScopes(): PriceScope[] {
  const scopes = new Map<string, PriceScope>();
  const known = inventory();
  if (known !== null) {
    for (const name of Object.keys(known.characters)) {
      const character = known.characters[name];
      scopes.set(scopeKey(character.ruleset, character.faction), { ruleset: character.ruleset, faction: character.faction });
    }
  }
  for (const character of state.settings.characters) {
    const snapshot = state.snapshots[character.slug];
    if (snapshot && snapshot.ruleset && snapshot.faction) {
      scopes.set(scopeKey(snapshot.ruleset, snapshot.faction), { ruleset: snapshot.ruleset, faction: snapshot.faction });
    }
  }
  return Array.from(scopes.values());
}

export function currentPriceScope(): PriceScope {
  const scopes = availableScopes();
  for (const scope of scopes) {
    if (scopeKey(scope.ruleset, scope.faction) === crafting.list.scope) {
      return scope;
    }
  }
  const character = selectedCharacter();
  if (character !== null && state.snapshots[character.slug]) {
    const snapshot = state.snapshots[character.slug];
    return { ruleset: snapshot.ruleset, faction: snapshot.faction as string };
  }
  if (scopes.length > 0) {
    return scopes[0];
  }
  return { ruleset: "", faction: "" };
}

export function ownFactionLetter(): string {
  if (currentPriceScope().faction === "Alliance") {
    return "A";
  }
  return "H";
}

export function isInScope(ruleset: string, faction: string): boolean {
  const scope = currentPriceScope();
  return ruleset === scope.ruleset && faction === scope.faction;
}

function discountedVendorOffer(itemId: number): Offer {
  return { price: craftingItem(itemId).vendorPrice * (1 - vendorDiscountRate(savedBarteringRank())), where: "vendor" };
}

export function vendorOffer(itemId: number): Offer | null {
  if (craftingItem(itemId).vendorPrice > 0 && isVendorSoldInBulk(state.questie, itemId, ownFactionLetter())) {
    return discountedVendorOffer(itemId);
  }
  return null;
}

function singleVendorOffer(itemId: number): Offer | null {
  if (craftingItem(itemId).vendorPrice > 0 && isVendorSoldFor(state.questie, itemId, ownFactionLetter())) {
    return discountedVendorOffer(itemId);
  }
  return null;
}

export function auctionOffer(itemId: number): Offer | null {
  const auctionPrice = unitCost(state.tsm, itemId);
  if (auctionPrice !== null && auctionPrice > 0 && !isBindOnPickup(itemId)) {
    return { price: auctionPrice, where: "auction house" };
  }
  return null;
}

export function buyOffer(itemId: number): Offer | null {
  const vendor = vendorOffer(itemId);
  if (vendor !== null) {
    return vendor;
  }
  return auctionOffer(itemId);
}

export function buyOneOffer(itemId: number): Offer | null {
  return preferredOffer(singleVendorOffer(itemId), auctionOffer(itemId));
}

function offerForMode(itemId: number, mode: PlanMode): Offer | null {
  if (mode === "vendor" && vendorOffer(itemId) !== null) {
    return vendorOffer(itemId);
  }
  if (mode === "ah" && auctionOffer(itemId) !== null) {
    return auctionOffer(itemId);
  }
  return buyOffer(itemId);
}

function canStillCraft(itemId: number, depth: number, path: number[]): boolean {
  return depth < MAX_RECIPE_DEPTH && path.indexOf(itemId) === -1;
}

function marketUnitCost(itemId: number, depth: number, path: number[]): MarketCost {
  const known = marketEntries();
  if (canStillCraft(itemId, depth, path) && known.has(itemId)) {
    return known.get(itemId) || null;
  }
  const offer = buyOffer(itemId);
  let best: MarketCost = null;
  if (offer !== null) {
    best = { cost: offer.price, mode: "buy" };
  }
  const recipe = cheapestRecipe(itemId, depth, path);
  if (recipe !== null && (best === null || recipe.unitCost < best.cost)) {
    best = { cost: recipe.unitCost, mode: "craft" };
  }
  if (depth === 0) {
    known.set(itemId, best);
  }
  return best;
}

export function marketCost(itemId: number): number | null {
  const market = marketUnitCost(itemId, 0, []);
  if (market === null) {
    return null;
  }
  return market.cost;
}

export function isCheaperToCraft(itemId: number): boolean {
  const market = marketUnitCost(itemId, 0, []);
  return market !== null && market.mode === "craft";
}

export function cheapestRecipeFor(itemId: number): Recipe | null {
  const cheapest = cheapestRecipe(itemId, 0, []);
  if (cheapest === null) {
    return null;
  }
  return cheapest.recipe;
}

function cheapestRecipe(itemId: number, depth: number, path: number[]): { recipe: Recipe; unitCost: number } | null {
  const recipes = crafting.recipesByItem.get(itemId);
  if (!recipes || depth >= MAX_RECIPE_DEPTH || path.indexOf(itemId) !== -1) {
    return null;
  }
  const nextPath = path.concat([itemId]);
  let best: { recipe: Recipe; unitCost: number } | null = null;
  for (const recipe of recipes) {
    let total = 0;
    let complete = true;
    for (const reagent of recipe.reagents) {
      const reagentCost = marketUnitCost(reagent[0], depth + 1, nextPath);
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

function anyRecipe(itemId: number, depth: number, path: number[]): Recipe | null {
  const cheapest = cheapestRecipe(itemId, depth, path);
  if (cheapest !== null) {
    return cheapest.recipe;
  }
  const recipes = crafting.recipesByItem.get(itemId);
  if (!recipes || depth >= MAX_RECIPE_DEPTH || path.indexOf(itemId) !== -1) {
    return null;
  }
  return recipes[0];
}

export function includedInventoryCharacters(): InventoryCharacter[] {
  const characters: InventoryCharacter[] = [];
  const known = inventory();
  if (known === null || !crafting.list.useInventory) {
    return characters;
  }
  for (const name of Object.keys(known.characters)) {
    const character = known.characters[name];
    if (crafting.list.excludedCharacters.indexOf(name) === -1 && isInScope(character.ruleset, character.faction)) {
      characters.push(character);
    }
  }
  return characters;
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

export function createStockPool(crafterName: string, ignoredCharacters: string[]): StockPool {
  const pool: StockPool = new Map();
  for (const character of includedInventoryCharacters()) {
    if (isIgnoredCharacter(character.name, crafterName, ignoredCharacters)) {
      continue;
    }
    for (const place of INVENTORY_PLACES) {
      for (const itemId of Object.keys(character[place])) {
        const numericId = Number(itemId);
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

function takeFromStock(pool: StockPool, itemId: number, quantity: number, owner: string | null): Holding[] {
  const taken: Holding[] = [];
  let remaining = quantity;
  let holdings = pool.get(itemId) || [];
  if (owner !== null) {
    holdings = sendersFirst(holdings, owner);
  }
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

function remainderMode(itemId: number, depth: number, path: number[]): PlanMode {
  const market = marketUnitCost(itemId, depth, path);
  if (market !== null) {
    return market.mode;
  }
  if (anyRecipe(itemId, depth, path) !== null) {
    return "craft";
  }
  return "buy";
}

function defaultMode(itemId: number, available: number, depth: number, path: number[]): PlanMode {
  if (available > 0) {
    return "own";
  }
  return remainderMode(itemId, depth, path);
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

function craftRemainder(node: PlanNode, remaining: number, pool: StockPool, overrides: Record<string, PlanMode>, depth: number, path: number[], options: PlanOptions): void {
  const recipe = anyRecipe(node.itemId, depth, path) as Recipe;
  node.recipe = recipe;
  node.craftCount = Math.ceil(remaining / recipe.quantity);
  node.crafter = options.crafters(recipe) || node.stockOwner;
  const nextPath = path.concat([node.itemId]);
  for (const reagent of recipe.reagents) {
    const child = planNode(reagent[0], reagent[1] * node.craftCount, pool, overrides, depth + 1, nextPath, options, node.crafter);
    node.children.push(child);
    node.cost += child.cost;
    node.missingPrice = node.missingPrice || child.missingPrice;
  }
}

function isWholeBatchDearerThanBuying(itemId: number, quantity: number, depth: number, path: number[]): boolean {
  const cheapest = cheapestRecipe(itemId, depth, path);
  const offer = buyOffer(itemId);
  if (cheapest === null || offer === null || cheapest.recipe.quantity === 1) {
    return false;
  }
  const batches = Math.ceil(quantity / cheapest.recipe.quantity);
  return offer.price * quantity < cheapest.unitCost * cheapest.recipe.quantity * batches;
}

function followsChoice(itemId: number, overrides: Record<string, PlanMode>, options: PlanOptions, depth: number, path: number[]): boolean {
  const chosen = options.restChoices[itemId];
  if (overrides[itemId] !== undefined || chosen === undefined) {
    return false;
  }
  return chosen !== "craft" || anyRecipe(itemId, depth, path) !== null;
}

function planNode(itemId: number, quantity: number, pool: StockPool, overrides: Record<string, PlanMode>, depth: number, path: number[], options: PlanOptions, owner: string | null): PlanNode {
  const available = stockAvailable(pool, itemId);
  let mode = overrides[itemId] || defaultMode(itemId, available, depth, path);
  if (mode === "craft" && anyRecipe(itemId, depth, path) === null) {
    mode = defaultMode(itemId, available, depth, path);
  }
  const node = emptyNode(itemId, quantity, available, mode, anyRecipe(itemId, depth, path) !== null);
  node.stockOwner = owner;
  node.recommended = remainderMode(itemId, depth, path);
  const isChosen = followsChoice(itemId, overrides, options, depth, path);
  node.vendorTotal = totalFor(vendorOffer(itemId), quantity);
  node.auctionTotal = totalFor(auctionOffer(itemId), quantity);
  const cheapest = cheapestRecipe(itemId, depth, path);
  if (cheapest !== null) {
    node.craftTotal = cheapest.unitCost * quantity;
  }
  let remaining = quantity;
  let howToGetRest = mode;
  if (mode === "own" || mode === "buy") {
    node.ownUsed = Math.min(available, quantity);
    node.taken = takeFromStock(pool, itemId, node.ownUsed, owner);
    remaining = quantity - node.ownUsed;
  }
  if (mode === "own") {
    howToGetRest = remainderMode(itemId, depth, path);
  }
  if (isChosen) {
    howToGetRest = options.restChoices[itemId];
  }
  if (remaining === 0) {
    return node;
  }
  if (howToGetRest === "craft" && overrides[itemId] === undefined && !isChosen && isWholeBatchDearerThanBuying(itemId, remaining, depth, path)) {
    howToGetRest = "buy";
    if (node.mode === "craft") {
      node.mode = "buy";
    }
  }
  if (howToGetRest === "craft") {
    craftRemainder(node, remaining, pool, overrides, depth, path, options);
    return node;
  }
  node.buyQuantity = remaining;
  node.buyOffer = offerForMode(itemId, howToGetRest);
  if (node.buyOffer === null) {
    node.missingPrice = true;
  } else {
    node.cost = node.buyOffer.price * remaining;
  }
  return node;
}

function planEntry(entry: CraftingEntry, pool: StockPool, overrides: Record<string, PlanMode>, options: PlanOptions): Plan {
  const root = planNode(entry.itemId, entry.quantity, pool, overrides, 0, [], options, null);
  return { entry: entry, root: root, readyMadeCost: totalFor(buyOffer(entry.itemId), entry.quantity) };
}

export function planEntries(entries: CraftingEntry[], pool: StockPool, overrides: Record<string, PlanMode>, options: PlanOptions): Plan[] {
  return entries.map(function planned(entry) {
    return planEntry(entry, pool, overrides, options);
  });
}

export function planList(crafterName: string): Plan[] {
  const options = defaultPlanOptions(crafterName);
  const sharedPool = createStockPool(crafterName, options.ignoredCharacters);
  const plans: Plan[] = [];
  for (const entry of crafting.list.entries) {
    let pool = sharedPool;
    if (!crafting.list.sharesMaterials) {
      pool = createStockPool(crafterName, options.ignoredCharacters);
    }
    plans.push(planEntry(entry, pool, crafting.list.overrides, options));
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
