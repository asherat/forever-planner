import "./legacy.ts";
import { isBindOnPickup } from "./crafting-plan.ts";
import type { Supply } from "./crafting-plan.ts";
import { unitCost } from "./prices.ts";

const AUCTION_HOUSE_CUT = 0.05;
const DISENCHANTABLE_QUALITY = 2;
const DISENCHANTABLE_KINDS = ["armor", "weapon"];
const SELL_PRICE = 0;
const QUALITY = 1;
const ITEM_LEVEL = 2;
const KIND = 3;

export interface MoneyBack {
  each: number;
  fallback: number;
  sellable: number;
  auction: number | null;
  saleRate: number;
  disenchant: number | null;
  vendor: number;
}

type ProductFacts = [number, number, number, string];

function productFacts(itemId: number): ProductFacts | null {
  const facts = (window.FOREVER_CRAFT_PRODUCTS || {})[itemId];
  if (facts === undefined) {
    return null;
  }
  return facts;
}

function canDisenchant(itemId: number, facts: ProductFacts | null, supply: Supply): boolean {
  if (!supply.hasEnchanter || supply.disenchant === null || facts === null) {
    return false;
  }
  return facts[QUALITY] >= DISENCHANTABLE_QUALITY && DISENCHANTABLE_KINDS.indexOf(facts[KIND]) !== -1 && supply.disenchant.excluded.indexOf(itemId) === -1;
}

export function disenchantValue(itemId: number, supply: Supply): number | null {
  const facts = productFacts(itemId);
  if (!canDisenchant(itemId, facts, supply) || facts === null || supply.disenchant === null) {
    return null;
  }
  let total = 0;
  let found = false;
  for (const material of supply.disenchant.materials) {
    for (const source of material.sources) {
      if (source.kind === facts[KIND] && source.quality === facts[QUALITY] && facts[ITEM_LEVEL] >= source.minItemLevel && facts[ITEM_LEVEL] <= source.maxItemLevel) {
        const price = auctionPriceOf(material.itemId, supply);
        if (price !== null) {
          total += source.amount * price * (1 - AUCTION_HOUSE_CUT) * saleRateOf(material.itemId, supply);
          found = true;
        }
      }
    }
  }
  if (!found) {
    return null;
  }
  return total;
}

function auctionPriceOf(itemId: number, supply: Supply): number | null {
  const price = unitCost(supply.tsm, itemId);
  if (price === null || supply.tsm === null || !supply.tsm.salePrices) {
    return price;
  }
  const sold = supply.tsm.salePrices[itemId];
  if (sold === undefined || sold <= 0) {
    return price;
  }
  return Math.min(price, sold);
}

function saleRateOf(itemId: number, supply: Supply): number {
  if (supply.tsm === null || !supply.tsm.saleRates) {
    return 0;
  }
  return supply.tsm.saleRates[itemId] || 0;
}

function soldPerDayOf(itemId: number, supply: Supply): number {
  if (supply.tsm === null || !supply.tsm.soldPerDay) {
    return 0;
  }
  return supply.tsm.soldPerDay[itemId] || 0;
}

export function moneyBackOf(itemId: number | null, supply: Supply, sellsOnAuctionHouse: boolean): MoneyBack {
  if (itemId === null) {
    return { each: 0, fallback: 0, sellable: 0, auction: null, saleRate: 0, disenchant: null, vendor: 0 };
  }
  const facts = productFacts(itemId);
  let vendor = 0;
  if (facts !== null) {
    vendor = facts[SELL_PRICE];
  }
  if (!sellsOnAuctionHouse) {
    return { each: vendor, fallback: vendor, sellable: 0, auction: null, saleRate: 0, disenchant: null, vendor: vendor };
  }
  const disenchant = disenchantValue(itemId, supply);
  const fallback = Math.max(vendor, disenchant || 0);
  let auction: number | null = null;
  let saleRate = 0;
  let sellable = 0;
  if (!isBindOnPickup(itemId)) {
    const price = auctionPriceOf(itemId, supply);
    if (price !== null) {
      auction = price * (1 - AUCTION_HOUSE_CUT);
      saleRate = saleRateOf(itemId, supply);
      sellable = soldPerDayOf(itemId, supply);
    }
  }
  const each = saleRate * Math.max(auction || 0, fallback) + (1 - saleRate) * fallback;
  return { each: each, fallback: fallback, sellable: sellable, auction: auction, saleRate: saleRate, disenchant: disenchant, vendor: vendor };
}

export function heldValueOf(itemId: number, supply: Supply): number {
  return moneyBackOf(itemId, supply, true).each;
}

export function moneyBackForCount(back: MoneyBack, count: number): number {
  const atAuction = Math.min(count, back.sellable);
  return atAuction * back.each + (count - atAuction) * back.fallback;
}
