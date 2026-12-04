<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { moneyAmountView } from "../ui/money-amount.ts";

const props = defineProps<{ copper: number; short?: boolean }>();

const view = computed(function amountView() {
  return moneyAmountView(props.copper, props.short);
});
</script>

<template>
  <span class="money" :title="view.title"><span v-if="view.isNegative" class="money-sign" aria-hidden="true">−</span><span v-for="part in view.coins" :key="part.coin" class="money-part" aria-hidden="true">{{ part.value }}<span :class="part.classes"></span></span><span class="visually-hidden">{{ view.exact }}</span></span>
</template>
