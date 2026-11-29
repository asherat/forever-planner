<script setup lang="ts">
import { computed, ref } from "vue";
import "../legacy.ts";
import { craftingItem } from "../crafting-plan.ts";
import { stepName } from "../profession-guide.ts";
import type { GuideStep } from "../profession-guide.ts";
import type { MaterialTreeRow } from "../ui/profession-page.ts";
import type { Tooltip } from "../ui/upgrade-card.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import ProfessionGuideMaterialTree from "./ProfessionGuideMaterialTree.vue";

const props = defineProps<{ step: GuideStep; from: number; colorClasses: string; colorText: string; done: boolean; craftFirst: string; keep: string; uses: string; cooldown: string; recipe: Tooltip; tools: string; materialTree: MaterialTreeRow[] }>();

const hasMaterialTree = computed(function materialTreeShown() {
  return props.materialTree.length > 0;
});

const materialsOpen = ref(false);

const materialsChevron = computed(function materialsChevronState() {
  if (materialsOpen.value) {
    return "material-chevron material-chevron-open";
  }
  return "material-chevron";
});

const materialsTitle = computed(function materialsHint() {
  if (materialsOpen.value) {
    return "Hide where the materials come from";
  }
  return "Show where the materials come from";
});

function materialsToggled(): void {
  materialsOpen.value = !materialsOpen.value;
}
const emit = defineEmits<{ toggle: [] }>();

const knownItemId = computed(function knownItem() {
  if (props.step.itemId === null || !window.FOREVER_CRAFTING_ITEMS[props.step.itemId]) {
    return null;
  }
  return props.step.itemId;
});

const name = computed(function craftedName() {
  return stepName(props.step.recipeId, props.step.itemId);
});

const rowClasses = computed(function stepClasses() {
  if (props.done) {
    return "guide-step panel guide-step-done";
  }
  return "guide-step panel";
});

const range = computed(function skillRange() {
  return props.from + " → " + props.step.to;
});

const crafts = computed(function craftCount() {
  if (props.craftFirst) {
    return "Then craft " + props.step.crafts + "×";
  }
  return "Craft " + props.step.crafts + "×";
});

const reagents = computed(function reagentText() {
  return props.step.reagents.map(function reagentLine(reagent) {
    return reagent[1] * props.step.crafts + "× " + craftingItem(reagent[0]).name;
  }).join(", ");
});

function toggled(): void {
  emit("toggle");
}
</script>

<template>
  <li :class="rowClasses">
    <label class="guide-step-check"><input type="checkbox" :checked="done" @change="toggled"><span class="guide-step-range">{{ range }}</span></label>
    <div class="guide-step-body">
      <p v-if="craftFirst" class="guide-step-craft-first">{{ craftFirst }}</p>
      <div class="guide-step-title">
        <span :class="colorClasses">{{ colorText }}</span>
        <span>{{ crafts }}</span>
        <span class="recipe-hover">
          <CraftingItemLabel v-if="knownItemId" :item-id="knownItemId" />
          <strong v-else tabindex="0">{{ name }}</strong>
          <ComparisonTooltip :tooltip="recipe" extra-class="tooltip-recipe" />
        </span>
        <span class="guide-step-cost"><MoneyAmount :copper="step.cost" /></span>
      </div>
      <button v-if="hasMaterialTree" type="button" class="guide-step-reagents material-toggle" :aria-expanded="materialsOpen" :title="materialsTitle" @click="materialsToggled"><span :class="materialsChevron" aria-hidden="true">›</span>{{ reagents }}</button>
      <p v-else class="muted guide-step-reagents">{{ reagents }}</p>
      <ProfessionGuideMaterialTree v-if="materialsOpen" :rows="materialTree" />
      <p v-if="tools" class="muted guide-step-reagents">{{ tools }}</p>
      <p v-if="cooldown" class="guide-step-reagents verdict-bad">{{ cooldown }}</p>
      <p v-if="uses" class="muted guide-step-reagents">{{ uses }}</p>
      <p v-if="keep" class="guide-step-craft-first">{{ keep }}</p>
    </div>
  </li>
</template>
