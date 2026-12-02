<script setup lang="ts">
import { computed } from "vue";
import { ICON_PATHS } from "../ui/icons.ts";
import type { IconName } from "../ui/icons.ts";

const props = defineProps<{ name: IconName }>();

const path = computed(function iconPath() {
  return ICON_PATHS[props.name];
});
</script>

<template>
  <svg class="app-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
</template>
