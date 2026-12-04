import "../legacy.ts";
import { formatMoney, roundedMoney } from "../prices.ts";

interface Coin {
  coin: string;
  value: number;
  classes: string;
}

export function displayedCopper(copper: number, short: boolean | undefined): number {
  if (short) {
    return roundedMoney(copper);
  }
  return Math.round(copper);
}

export function moneyCoins(shownCopper: number): Coin[] {
  const amount = Math.abs(shownCopper);
  const amounts = [
    { value: Math.floor(amount / 10000), coin: "gold" },
    { value: Math.floor((amount % 10000) / 100), coin: "silver" },
    { value: amount % 100, coin: "copper" }
  ];
  const shown: Coin[] = [];
  for (const part of amounts) {
    if (part.value === 0 && !(part.coin === "copper" && shown.length === 0)) {
      continue;
    }
    shown.push({ coin: part.coin, value: part.value, classes: "coin coin-" + part.coin });
  }
  return shown;
}

export function exactMoneyText(copper: number): string {
  const amount = Math.abs(Math.round(copper));
  if (Math.round(copper) < 0) {
    return "minus " + formatMoney(amount);
  }
  return formatMoney(amount);
}

export function exactMoneyTitle(copper: number, short: boolean | undefined): string | undefined {
  if (short && Math.abs(Math.round(copper)) !== Math.abs(displayedCopper(copper, short))) {
    return exactMoneyText(copper);
  }
  return undefined;
}
