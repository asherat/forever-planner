<script setup lang="ts">
import type { PlanPath } from "../types.ts";
import type { PlanTab } from "../ui/profession-stage-rows.ts";
import { MAKING_PLAN_LABEL } from "../ui/planning.ts";
import MoneyAmount from "./MoneyAmount.vue";

defineProps<{ tabs: PlanTab[] }>();
const emit = defineEmits<{ choose: [path: PlanPath] }>();

function tabClasses(tab: PlanTab): string {
  if (tab.open) {
    return "guide-tab guide-tab-open";
  }
  return "guide-tab";
}

function chosen(tab: PlanTab): void {
  emit("choose", tab.path);
}
</script>

<template>
  <div class="guide-tabs" role="tablist" aria-label="Plan">
    <button v-for="tab in tabs" :key="tab.path" type="button" role="tab" :aria-selected="tab.open" :class="tabClasses(tab)" @click="chosen(tab)">
      <span class="guide-tab-title">{{ tab.title }}</span>
      <span v-if="tab.busy" class="guide-tab-numbers muted">{{ MAKING_PLAN_LABEL }}</span>
      <span v-else-if="tab.hasPlan" class="guide-tab-numbers">
        <span>{{ "costs " }}<MoneyAmount :copper="tab.total" /></span>
        <span>{{ "back " }}<MoneyAmount :copper="tab.moneyBack" /></span>
        <span class="guide-tab-net">{{ "net " }}<MoneyAmount :copper="tab.net" /></span>
      </span>
      <span v-else class="guide-tab-numbers muted">No plan yet</span>
      <span v-if="tab.showsRisk" class="guide-tab-risk"><MoneyAmount :copper="tab.salesBack" />{{ " of the money back needs auction house sales" }}</span>
    </button>
  </div>
</template>
