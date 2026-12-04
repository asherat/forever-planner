<script setup lang="ts">
import { computed } from "vue";
import type { Snapshot } from "../types.ts";
import { removePick } from "../ui/gear-plan.ts";
import type { PlanEntry } from "../ui/gear-plan.ts";
import { entryPriceLabel, entryQuest, entrySourceLine, entryUnknownText, planEntryClassName } from "../ui/plan-entry.ts";
import ItemIcon from "./ItemIcon.vue";
import MoneyAmount from "./MoneyAmount.vue";
import QuestSteps from "./QuestSteps.vue";
import SourceLine from "./SourceLine.vue";
import WowheadLink from "./WowheadLink.vue";

const props = defineProps<{ entry: PlanEntry; snapshot: Snapshot }>();

const quest = computed(function questView() {
  return entryQuest(props.entry);
});

const sourceLine = computed(function placedSource() {
  return entrySourceLine(props.entry);
});

const priceLabel = computed(function priceText() {
  return entryPriceLabel(props.entry);
});

const hasPrice = computed(function priceKnown() {
  return props.entry.price !== null;
});

const price = computed(function priceValue() {
  return props.entry.price || 0;
});

const slotText = computed(function slotLabel() {
  return " · " + props.entry.slotLabel;
});

const unknownText = computed(function noSourceText() {
  return entryUnknownText(props.entry);
});

const entryClasses = computed(function planEntryClasses() {
  return planEntryClassName(props.entry);
});

const removeLabel = computed(function removeText() {
  return "Remove " + props.entry.item.name + " from your plan";
});

function remove(): void {
  removePick(props.entry.slotKey, props.entry.item);
}
</script>

<template>
  <li :class="entryClasses">
    <div class="plan-entry-header">
      <ItemIcon :item="entry.item" size="icon-small" />
      <span class="plan-entry-name"><WowheadLink :item="entry.item" /><span class="muted">{{ slotText }}</span></span>
      <button type="button" class="cart-remove" :aria-label="removeLabel" @click="remove">×</button>
    </div>
    <div v-if="entry.offPathNote" class="option-off-path-note">{{ entry.offPathNote }}</div>
    <QuestSteps v-if="quest" :quest-id="quest.questId" :quest-name="quest.name" :snapshot="snapshot" />
    <ul v-else-if="sourceLine" class="sources"><SourceLine :source="sourceLine" /></ul>
    <div v-if="hasPrice" class="plan-entry-price">{{ priceLabel }}<MoneyAmount :copper="price" /></div>
    <div v-if="unknownText" class="muted">{{ unknownText }}</div>
  </li>
</template>
