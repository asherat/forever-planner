<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { Character, SlotDefinition, Snapshot, UpgradeOptions } from "../types.ts";
import { characterPlan, pickedItem, slotPicks } from "../ui/gear-plan.ts";
import { comparisonTooltip, itemTooltip, slotGainBadge } from "../ui/upgrade-card.ts";
import type { Tooltip } from "../ui/upgrade-card.ts";
import { mainHandSwing } from "../scoring.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";

const props = defineProps<{ slotDefinition: SlotDefinition; snapshot: Snapshot; character: Character; options: UpgradeOptions | null }>();

const slotClasses = computed(function slotClass() {
  return "slot slot-" + props.slotDefinition.column;
});

const equippedItem = computed(function equippedOf() {
  return props.snapshot.equipment[props.slotDefinition.key] || null;
});

const equippedTooltip = computed(function equippedView(): Tooltip {
  if (equippedItem.value === null) {
    return { title: props.slotDefinition.label, titleClass: "", subtitle: "Empty", lines: [] };
  }
  return itemTooltip(equippedItem.value, props.slotDefinition.label, mainHandSwing(props.snapshot));
});

const pickedOne = computed(function firstPick() {
  const picks = slotPicks(characterPlan(props.character), props.slotDefinition.key);
  if (picks.length === 0) {
    return null;
  }
  return pickedItem(picks[0]);
});

const upgrade = computed(function upgradeView(): { label: string; tooltip: Tooltip } | null {
  if (pickedOne.value !== null) {
    return { label: "In your plan", tooltip: comparisonTooltip(props.slotDefinition, props.snapshot, props.character, { item: pickedOne.value, availableLevel: 0, routeLeg: null, gain: 0 }) };
  }
  if (props.options !== null) {
    return { label: "Best upgrade", tooltip: comparisonTooltip(props.slotDefinition, props.snapshot, props.character, props.options.best) };
  }
  return null;
});

const ghostItem = computed(function ghostOf() {
  if (equippedItem.value !== null) {
    return null;
  }
  if (pickedOne.value !== null) {
    return pickedOne.value;
  }
  if (props.options !== null) {
    return props.options.best.item;
  }
  return null;
});

const gainBadge = computed(function badgeText() {
  if (props.options === null) {
    return "";
  }
  return slotGainBadge(props.options.best, props.character);
});

const target = computed(function slotTarget() {
  if (props.options === null && pickedOne.value === null) {
    return undefined;
  }
  return "#upgrade-" + props.slotDefinition.key;
});

const label = computed(function slotLabel() {
  let text = props.slotDefinition.label + ": ";
  if (equippedItem.value === null) {
    text += "empty";
  } else {
    text += equippedItem.value.name;
  }
  if (gainBadge.value) {
    text += ". Best upgrade " + gainBadge.value;
  }
  if (pickedOne.value !== null) {
    text += ". In your plan: " + pickedOne.value.name;
  }
  return text;
});
</script>

<template>
  <a :class="slotClasses" :href="target" :aria-label="label" tabindex="0">
    <ItemIcon v-if="equippedItem" :item="equippedItem" size="icon-large" />
    <span v-else-if="ghostItem" class="slot-ghost"><ItemIcon :item="ghostItem" size="icon-large" /></span>
    <span v-else class="item-icon icon-large icon-empty"></span>
    <span v-if="pickedOne" class="slot-badge slot-badge-picked" aria-hidden="true">✓</span>
    <span v-else-if="gainBadge" class="slot-badge slot-badge-gain" aria-hidden="true">{{ gainBadge }}</span>
    <span class="slot-tooltips">
      <ComparisonTooltip :tooltip="equippedTooltip" extra-class="" label="Equipped" />
      <ComparisonTooltip v-if="upgrade" :tooltip="upgrade.tooltip" extra-class="tooltip-comparison" :label="upgrade.label" />
    </span>
  </a>
</template>
