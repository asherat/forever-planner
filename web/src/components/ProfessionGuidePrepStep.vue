<script setup lang="ts">
import { computed } from "vue";
import { guideStepClasses } from "../ui/profession-step-rows.ts";
import type { PrepRow } from "../ui/profession-step-rows.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import ProfessionGuideMaterialTree from "./ProfessionGuideMaterialTree.vue";
import ProfessionGuideSkillBar from "./ProfessionGuideSkillBar.vue";

const props = defineProps<{ prep: PrepRow }>();
const emit = defineEmits<{ toggle: [] }>();

const hasMaterialTree = computed(function materialTreeShown() {
  return props.prep.materialTree.length > 0;
});

const rowClasses = computed(function prepClasses() {
  return guideStepClasses(props.prep.done);
});

function toggled(): void {
  emit("toggle");
}
</script>

<template>
  <li :class="rowClasses">
    <label class="guide-step-check"><input type="checkbox" :checked="prep.done" @change="toggled"><span class="guide-step-range">{{ prep.range }}</span></label>
    <div class="guide-step-body">
      <div class="guide-step-title">
        <ProfessionGuideSkillBar :bar="prep.bar" />
        <span>{{ prep.crafts }}</span>
        <CraftingItemLabel :item-id="prep.itemId" />
      </div>
      <ProfessionGuideMaterialTree v-if="hasMaterialTree" :rows="prep.materialTree" />
      <p v-else class="muted guide-step-reagents">{{ prep.reagents }}</p>
      <p class="guide-step-craft-first">{{ prep.keep }}</p>
    </div>
  </li>
</template>
