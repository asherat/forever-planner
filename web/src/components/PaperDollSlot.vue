<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { Character, SlotDefinition, Snapshot, UpgradeOptions } from "../types.ts";
import { paperDollSlotView } from "../ui/paper-doll-slot.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";

const props = defineProps<{ slotDefinition: SlotDefinition; snapshot: Snapshot; character: Character; options: UpgradeOptions | null }>();

const view = computed(function slotView() {
  return paperDollSlotView(props.slotDefinition, props.snapshot, props.character, props.options);
});
</script>

<template>
  <a :class="view.classes" :href="view.href" :aria-label="view.label" tabindex="0">
    <ItemIcon v-if="view.equipped" :item="view.equipped" size="icon-large" />
    <span v-else-if="view.ghost" class="slot-ghost"><ItemIcon :item="view.ghost" size="icon-large" /></span>
    <span v-else class="item-icon icon-large icon-empty"></span>
    <span v-if="view.isPicked" class="slot-badge slot-badge-picked" aria-hidden="true">✓</span>
    <span v-else-if="view.badge" class="slot-badge slot-badge-gain" aria-hidden="true">{{ view.badge }}</span>
    <span class="slot-tooltips">
      <ComparisonTooltip :tooltip="view.equippedTooltip" extra-class="" label="Equipped" />
      <ComparisonTooltip v-if="view.upgrade" :tooltip="view.upgrade.tooltip" extra-class="tooltip-comparison" :label="view.upgrade.label" />
    </span>
  </a>
</template>
