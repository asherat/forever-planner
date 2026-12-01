<script setup lang="ts">
import { computed, ref } from "vue";
import "../legacy.ts";
import type { Item } from "../types.ts";
import { iconUrlForItem, qualityClass, unknownIconUrl } from "../prices.ts";

const props = defineProps<{ item: Item; size: string }>();

const failedUrl = ref("");

const classes = computed(function iconClasses() {
  return "item-icon " + props.size + " " + qualityClass(props.item.quality);
});

const source = computed(function iconSource() {
  const url = iconUrlForItem(props.item);
  if (url === failedUrl.value) {
    return unknownIconUrl();
  }
  return url;
});

function iconFailed() {
  failedUrl.value = iconUrlForItem(props.item);
}
</script>

<template>
  <img :class="classes" :src="source" alt="" loading="lazy" @error="iconFailed">
</template>
