<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { craftingItem } from "../crafting-plan.ts";
import { stepName } from "../profession-guide.ts";
import type { GuideStep } from "../profession-guide.ts";
import type { MaterialTreeRow, SkillBar, StepMoneyBackView } from "../ui/profession-step-rows.ts";
import type { Tooltip } from "../ui/upgrade-card.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import ProfessionGuideMaterialTree from "./ProfessionGuideMaterialTree.vue";
import ProfessionGuideSkillBar from "./ProfessionGuideSkillBar.vue";

const props = defineProps<{ step: GuideStep; from: number; craftsText: string; craftsHint: string; bar: SkillBar; done: boolean; keep: string; uses: string; moneyBack: StepMoneyBackView | null; cooldown: string; recipe: Tooltip; materialTree: MaterialTreeRow[] }>();
const emit = defineEmits<{ toggle: [] }>();

const netClasses = computed(function netClass() {
  if (props.moneyBack !== null && props.moneyBack.net < 0) {
    return "guide-step-money-net gain-positive";
  }
  return "guide-step-money-net";
});

const hasMaterialTree = computed(function materialTreeShown() {
  return props.materialTree.length > 0;
});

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
      <div class="guide-step-title">
        <ProfessionGuideSkillBar :bar="bar" />
        <span :title="craftsHint">{{ craftsText }}</span>
        <span class="recipe-hover">
          <CraftingItemLabel v-if="knownItemId" :item-id="knownItemId" />
          <strong v-else tabindex="0">{{ name }}</strong>
          <ComparisonTooltip :tooltip="recipe" extra-class="tooltip-recipe" />
        </span>
        <dl v-if="moneyBack" class="guide-step-money" :title="moneyBack.detail">
          <dt>Cost</dt>
          <dd><MoneyAmount :copper="step.cost" /></dd>
          <dt>{{ moneyBack.label }}</dt>
          <dd><MoneyAmount :copper="moneyBack.total" /></dd>
          <dt class="guide-step-money-net">Net</dt>
          <dd :class="netClasses"><MoneyAmount :copper="moneyBack.net" /></dd>
        </dl>
        <span v-else class="guide-step-cost"><MoneyAmount :copper="step.cost" /></span>
      </div>
      <ProfessionGuideMaterialTree v-if="hasMaterialTree" :rows="materialTree" />
      <p v-else class="muted guide-step-reagents">{{ reagents }}</p>
      <p v-if="cooldown" class="guide-step-reagents verdict-bad">{{ cooldown }}</p>
      <p v-if="uses" class="muted guide-step-reagents">{{ uses }}</p>
      <p v-if="keep" class="guide-step-craft-first">{{ keep }}</p>
    </div>
  </li>
</template>
