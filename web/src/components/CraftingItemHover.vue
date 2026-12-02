<script setup lang="ts">
import { computed } from "vue";
import { loadItemData } from "../ui/item-data.ts";
import { craftedItemTooltip } from "../ui/item-tooltip.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";

const props = defineProps<{ itemId: number }>();

const tooltip = computed(function itemStats() {
  return craftedItemTooltip(props.itemId);
});

function pointedAt(): void {
  loadItemData();
}
</script>

<template>
  <span class="item-hover" tabindex="0" @mouseenter="pointedAt" @focus="pointedAt"><CraftingItemLabel :item-id="itemId" /><ComparisonTooltip :tooltip="tooltip" extra-class="tooltip-comparison" /></span>
</template>
