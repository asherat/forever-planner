<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { ItemSource } from "../types.ts";
import { sourceLineView } from "../ui/source-line.ts";
import AppIcon from "./AppIcon.vue";

const props = defineProps<{ source: ItemSource }>();

const view = computed(function lineView() {
  return sourceLineView(props.source);
});
</script>

<template>
  <li :class="view.classes" v-bind="view.mapAttributes" :tabindex="view.tabIndex">
    <AppIcon :name="view.icon" />
    <template v-if="view.linked">{{ view.linked.prefix }}<a class="wowhead-link" :href="view.linked.url" target="_blank" rel="noopener">{{ view.linked.name }}</a>{{ view.linked.suffix }}</template>
    <template v-else>{{ view.plainText }}</template>
  </li>
</template>
