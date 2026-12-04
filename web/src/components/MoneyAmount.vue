<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { displayedCopper, exactMoneyText, exactMoneyTitle, moneyCoins } from "../ui/money-amount.ts";

const props = defineProps<{ copper: number; short?: boolean }>();

const shownCopper = computed(function copperShown() {
  return displayedCopper(props.copper, props.short);
});

const isNegative = computed(function negativeAmount() {
  return shownCopper.value < 0;
});

const coins = computed(function shownCoins() {
  return moneyCoins(shownCopper.value);
});

const exact = computed(function exactMoney() {
  return exactMoneyText(props.copper);
});

const title = computed(function exactTitle() {
  return exactMoneyTitle(props.copper, props.short);
});
</script>

<template>
  <span class="money" :title="title"><span v-if="isNegative" class="money-sign" aria-hidden="true">−</span><span v-for="part in coins" :key="part.coin" class="money-part" aria-hidden="true">{{ part.value }}<span :class="part.classes"></span></span><span class="visually-hidden">{{ exact }}</span></span>
</template>
