<script setup lang="ts">
import { computed } from "vue";
import type { LearnRow } from "../ui/profession-step-rows.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import RecipeSourceLines from "./RecipeSourceLines.vue";

const props = defineProps<{ learn: LearnRow }>();
const emit = defineEmits<{ toggle: [] }>();

const rowClasses = computed(function learnClasses() {
  if (props.learn.done) {
    return "guide-step panel guide-learn-step guide-step-done";
  }
  return "guide-step panel guide-learn-step";
});

function toggled(): void {
  emit("toggle");
}
</script>

<template>
  <li :class="rowClasses">
    <label class="guide-step-check"><input type="checkbox" :checked="learn.done" @change="toggled"><span class="guide-step-range">{{ learn.range }}</span></label>
    <div class="guide-step-body">
      <div class="guide-step-title">
        <strong>Learn</strong>
        <span v-for="item in learn.items" :key="item.key" class="guide-check-item"><CraftingItemLabel :item-id="item.itemId" /></span>
        <span v-if="learn.names">{{ learn.names }}</span>
        <span v-if="learn.learnable" class="muted guide-check-detail">{{ learn.learnable }}</span>
        <span v-if="learn.cost > 0" class="guide-step-cost"><MoneyAmount :copper="learn.cost" /></span>
      </div>
      <p v-if="learn.source" class="muted guide-step-reagents guide-learn-sources"><RecipeSourceLines :source="learn.source" /></p>
    </div>
  </li>
</template>
