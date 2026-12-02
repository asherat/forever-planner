<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { formatMoney, roundedMoney } from "../prices.ts";

const props = defineProps<{ copper: number; short?: boolean }>();

interface Coin {
  coin: string;
  value: number;
  classes: string;
}

const shownCopper = computed(function copperShown() {
  if (props.short) {
    return roundedMoney(props.copper);
  }
  return Math.round(props.copper);
});

const isNegative = computed(function negativeAmount() {
  return shownCopper.value < 0;
});

const rounded = computed(function roundedCopper() {
  return Math.abs(shownCopper.value);
});

const coins = computed(function shownCoins() {
  const amounts = [
    { value: Math.floor(rounded.value / 10000), coin: "gold" },
    { value: Math.floor((rounded.value % 10000) / 100), coin: "silver" },
    { value: rounded.value % 100, coin: "copper" }
  ];
  const shown: Coin[] = [];
  for (const amount of amounts) {
    if (amount.value === 0 && !(amount.coin === "copper" && shown.length === 0)) {
      continue;
    }
    shown.push({ coin: amount.coin, value: amount.value, classes: "coin coin-" + amount.coin });
  }
  return shown;
});

const exact = computed(function exactMoney() {
  const amount = Math.abs(Math.round(props.copper));
  if (Math.round(props.copper) < 0) {
    return "minus " + formatMoney(amount);
  }
  return formatMoney(amount);
});

const title = computed(function exactTitle() {
  if (props.short && Math.abs(Math.round(props.copper)) !== rounded.value) {
    return exact.value;
  }
  return undefined;
});
</script>

<template>
  <span class="money" :title="title"><span v-if="isNegative" class="money-sign" aria-hidden="true">−</span><span v-for="part in coins" :key="part.coin" class="money-part" aria-hidden="true">{{ part.value }}<span :class="part.classes"></span></span><span class="visually-hidden">{{ exact }}</span></span>
</template>
