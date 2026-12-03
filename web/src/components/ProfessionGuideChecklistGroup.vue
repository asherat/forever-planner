<script setup lang="ts">
import { computed } from "vue";
import { groupSummary } from "../ui/profession-checklist.ts";
import type { ChecklistGroup, ChecklistLine } from "../ui/profession-checklist.ts";
import type { ExportLine } from "../ui/shopping-export.ts";
import ClassIcon from "./ClassIcon.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import ProfessionGuideChecklistLine from "./ProfessionGuideChecklistLine.vue";
import ShoppingCopyButtons from "./ShoppingCopyButtons.vue";

const props = defineProps<{ group: ChecklistGroup; tickAllLabel: string; hasMaterials: boolean; exportName: string; toBuy: ExportLine[]; hasToBuy: boolean }>();
const emit = defineEmits<{ toggleBought: [key: string]; toggleTask: [key: string]; toggleAll: []; skipPattern: [recipeId: number] }>();

const showsTickAll = computed(function tickAllShown() {
  return props.group.isShop && props.hasMaterials;
});

const showsCopyButtons = computed(function copyButtonsShown() {
  return props.group.isShop && props.hasToBuy;
});

const summary = computed(function groupSummaryView() {
  return groupSummary(props.group);
});

const wrapperTag = computed(function wrapperElement() {
  if (props.group.folds) {
    return "details";
  }
  return "section";
});

const headTag = computed(function headElement() {
  if (props.group.folds) {
    return "summary";
  }
  return "div";
});

const wrapperAttributes = computed(function foldState() {
  if (props.group.folds) {
    return { open: !summary.value.done };
  }
  return {};
});

const groupClasses = computed(function groupClassList() {
  if (summary.value.done) {
    return "panel guide-group guide-group-done";
  }
  return "panel guide-group";
});

const hasBags = computed(function anyInBags() {
  return props.group.bags.length > 0;
});

function lineToggled(line: ChecklistLine): void {
  if (line.tick === "bought") {
    emit("toggleBought", line.key);
  } else {
    emit("toggleTask", line.key);
  }
}

function allToggled(): void {
  emit("toggleAll");
}

function patternSkipped(recipeId: number): void {
  emit("skipPattern", recipeId);
}
</script>

<template>
  <component :is="wrapperTag" :class="groupClasses" v-bind="wrapperAttributes">
    <component :is="headTag" class="guide-group-head">
      <span class="guide-group-number">{{ group.number }}</span>
      <h3 class="guide-group-title"><ClassIcon :url="group.look.icon" /><span :class="group.look.nameClass">{{ group.name }}</span><span v-if="group.place">{{ group.place }}</span></h3>
      <span v-if="group.subtitle" class="muted guide-group-subtitle">{{ group.subtitle }}</span>
      <span class="guide-group-summary">
        <span v-if="summary.progress" class="muted">{{ summary.progress }}</span>
        <MoneyAmount v-if="summary.cost > 0" :copper="summary.cost" />
      </span>
      <span v-if="group.folds" class="guide-group-fold" aria-hidden="true"><span class="material-chevron guide-group-chevron">›</span></span>
    </component>
    <button v-if="showsTickAll" type="button" class="link guide-group-action" @click="allToggled">{{ tickAllLabel }}</button>
    <ul class="guide-check-list">
      <ProfessionGuideChecklistLine v-for="line in group.lines" :key="line.key" :line="line" @toggle="lineToggled(line)" @skip-pattern="patternSkipped" />
    </ul>
    <p v-if="hasBags" class="muted guide-group-bags">
      <span>Already in your bags:</span>
      <span v-for="item in group.bags" :key="item.key" class="guide-check-item">{{ item.quantity }} <CraftingItemLabel :item-id="item.itemId" /></span>
    </p>
    <ShoppingCopyButtons v-if="showsCopyButtons" :list-name="exportName" :lines="toBuy" />
  </component>
</template>
