<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { Character, SlotDefinition, Snapshot, UpgradeOptions } from "../types.ts";
import { equippedSlotTooltip, firstPickedItem, slotAriaLabel, slotBadgeText, slotGhostItem, slotHref, slotUpgradeTooltip } from "../ui/paper-doll-slot.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";

const props = defineProps<{ slotDefinition: SlotDefinition; snapshot: Snapshot; character: Character; options: UpgradeOptions | null }>();

const slotClasses = computed(function slotClass() {
  return "slot slot-" + props.slotDefinition.column;
});

const equippedItem = computed(function equippedOf() {
  return props.snapshot.equipment[props.slotDefinition.key] || null;
});

const equippedTooltip = computed(function equippedView() {
  return equippedSlotTooltip(props.slotDefinition, props.snapshot, equippedItem.value);
});

const pickedOne = computed(function firstPick() {
  return firstPickedItem(props.character, props.slotDefinition.key);
});

const upgrade = computed(function upgradeView() {
  return slotUpgradeTooltip(props.slotDefinition, props.snapshot, props.character, pickedOne.value, props.options);
});

const ghostItem = computed(function ghostOf() {
  return slotGhostItem(equippedItem.value, pickedOne.value, props.options);
});

const gainBadge = computed(function badgeText() {
  return slotBadgeText(props.options, props.character);
});

const target = computed(function slotTarget() {
  return slotHref(props.slotDefinition.key, props.options, pickedOne.value);
});

const label = computed(function slotLabel() {
  return slotAriaLabel(props.slotDefinition.label, equippedItem.value, gainBadge.value, pickedOne.value);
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
