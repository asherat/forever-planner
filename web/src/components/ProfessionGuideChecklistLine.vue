<script setup lang="ts">
import { computed } from "vue";
import type { ChecklistLine } from "../ui/profession-checklist.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import RecipeSourceLines from "./RecipeSourceLines.vue";

const props = defineProps<{ line: ChecklistLine }>();
const emit = defineEmits<{ toggle: []; skipPattern: [recipeId: number] }>();

const textClasses = computed(function textLayout() {
  if (props.line.items.length > 1) {
    return "guide-check-text guide-check-stacked";
  }
  return "guide-check-text";
});

const lineClasses = computed(function lineState() {
  if (props.line.done) {
    return "guide-check-line guide-check-done";
  }
  return "guide-check-line";
});

function toggled(): void {
  emit("toggle");
}

function patternSkipped(): void {
  if (props.line.pattern !== null) {
    emit("skipPattern", props.line.pattern.key);
  }
}
</script>

<template>
  <li :class="lineClasses">
    <label class="guide-check-main">
      <input type="checkbox" :checked="line.done" @change="toggled">
      <span :class="textClasses">
        <span v-if="line.person" class="guide-check-label">{{ line.labelStart }}<span :class="line.personClass">{{ line.person }}</span>{{ line.labelEnd }}</span>
        <span v-else class="guide-check-label">{{ line.label }}</span>
        <template v-if="line.pattern"><strong>{{ line.pattern.name }}</strong><span class="muted guide-check-detail">{{ line.pattern.where }}</span></template>
        <span v-for="item in line.items" :key="item.key" class="guide-check-item">{{ item.quantity }} <CraftingItemLabel :item-id="item.itemId" /><span v-if="item.detail" class="muted guide-check-detail">{{ item.detail }}</span></span>
        <span v-if="line.note" class="muted guide-check-detail guide-check-note">{{ line.note }}</span>
      </span>
    </label>
    <span v-if="line.hasCost" class="guide-check-cost"><MoneyAmount v-if="line.hasPrice" :copper="line.cost" /><span v-else class="muted">no price</span></span>
    <div v-if="line.pattern" class="guide-check-pattern">
      <RecipeSourceLines :source="line.pattern.source" />
      <span class="guide-check-skip"><button type="button" class="link" @click="patternSkipped">Skip this pattern</button><span v-if="line.pattern.skipNote" class="muted">: {{ line.pattern.skipNote.text }}<MoneyAmount v-if="line.pattern.skipNote.copper !== null" :copper="line.pattern.skipNote.copper" />{{ line.pattern.skipNote.after }}</span></span>
    </div>
  </li>
</template>
