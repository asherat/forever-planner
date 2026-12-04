<script setup lang="ts">
import { computed, ref } from "vue";
import "../legacy.ts";
import type { Item } from "../types.ts";
import { iconUrlForItem, qualityClass } from "../prices.ts";
import { itemIconUrl } from "../ui/item-icon.ts";

const props = defineProps<{ item: Item; size: string }>();

const failedUrl = ref("");

const classes = computed(function iconClasses() {
  return "item-icon " + props.size + " " + qualityClass(props.item.quality);
});

const source = computed(function iconSource() {
  return itemIconUrl(props.item, failedUrl.value);
});

function iconFailed() {
  failedUrl.value = iconUrlForItem(props.item);
}
</script>

<template>
  <img :class="classes" :src="source" alt="" loading="lazy" @error="iconFailed">
</template>
