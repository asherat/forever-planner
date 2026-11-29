<script setup lang="ts">
import { computed, ref } from "vue";
import { chooseMaterialSource } from "../ui/profession-page.ts";
import type { MaterialTreeRow, SourceOption } from "../ui/profession-page.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";

const props = defineProps<{ row: MaterialTreeRow }>();

const isOpen = ref(false);

const chevronClasses = computed(function chevronState() {
  if (isOpen.value) {
    return "material-chevron material-chevron-open";
  }
  return "material-chevron";
});

const expandLabel = computed(function expandText() {
  if (isOpen.value) {
    return "Hide what it's made from";
  }
  return "Show what it's made from";
});

function toggled(): void {
  isOpen.value = !isOpen.value;
}

function chosen(option: SourceOption): void {
  chooseMaterialSource(props.row.itemId, option.source);
}
</script>

<template>
  <li :class="row.status">
    <div class="material-line">
      <button v-if="row.hasChildren" type="button" class="material-expand" :aria-expanded="isOpen" :aria-label="expandLabel" @click="toggled"><span :class="chevronClasses" aria-hidden="true">›</span></button>
      <span v-else class="material-expand-space" aria-hidden="true"></span>
      <span class="recipe-hover material-hover" tabindex="0"><span class="material-count">{{ row.count }}</span><CraftingItemLabel :item-id="row.itemId" /><ComparisonTooltip :tooltip="row.owners" extra-class="tooltip-recipe" /></span>
      <span v-if="row.fixedSource" class="muted material-fixed">{{ row.fixedSource }}</span>
      <button v-for="option in row.options" :key="option.key" type="button" :class="option.classes" @click="chosen(option)">{{ option.label + " " }}<MoneyAmount :copper="option.cost" /></button>
    </div>
    <ul v-if="isOpen" class="material-tree">
      <ProfessionGuideMaterialRow v-for="child in row.children" :key="child.key" :row="child" />
    </ul>
  </li>
</template>
