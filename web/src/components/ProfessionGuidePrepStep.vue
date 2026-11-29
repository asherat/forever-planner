<script setup lang="ts">
import { computed } from "vue";
import type { PrepRow } from "../ui/profession-page.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import ProfessionGuideMaterialTree from "./ProfessionGuideMaterialTree.vue";

const props = defineProps<{ prep: PrepRow }>();

const hasMaterialTree = computed(function materialTreeShown() {
  return props.prep.materialTree.length > 0;
});

const barStyle = computed(function barBackground() {
  return { background: props.prep.bar.background };
});
</script>

<template>
  <li class="guide-step panel">
    <span class="guide-step-check guide-step-range guide-step-no-check">{{ prep.range }}</span>
    <div class="guide-step-body">
      <div class="guide-step-title">
        <span class="skill-bar" :style="barStyle" :title="prep.bar.title" role="img" :aria-label="prep.bar.title"></span>
        <span>{{ prep.crafts }}</span>
        <CraftingItemLabel :item-id="prep.itemId" />
      </div>
      <ProfessionGuideMaterialTree v-if="hasMaterialTree" :rows="prep.materialTree" />
      <p v-else class="muted guide-step-reagents">{{ prep.reagents }}</p>
      <p class="guide-step-craft-first">{{ prep.keep }}</p>
    </div>
  </li>
</template>
