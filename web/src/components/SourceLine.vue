<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { ItemSource } from "../types.ts";
import type { MapAttributes } from "../ui/map-target.ts";
import { describeSource } from "../ui/upgrade-card.ts";
import { linkedSourceOf, sourceLineClasses, sourceLineTabIndex, sourceMapAttributes } from "../ui/source-line.ts";
import { sourceIcon } from "../ui/icons.ts";
import AppIcon from "./AppIcon.vue";

const props = defineProps<{ source: ItemSource }>();

const linked = computed(function linkedSource() {
  return linkedSourceOf(props.source);
});

const icon = computed(function iconOf() {
  return sourceIcon(props.source.type);
});

const plainText = computed(function sourceText() {
  return describeSource(props.source);
});

const mapAttributes = computed(function sourceMap(): MapAttributes {
  return sourceMapAttributes(props.source);
});

const classes = computed(function lineClasses() {
  return sourceLineClasses(mapAttributes.value);
});

const focusable = computed(function lineTabIndex() {
  return sourceLineTabIndex(mapAttributes.value);
});
</script>

<template>
  <li :class="classes" v-bind="mapAttributes" :tabindex="focusable">
    <AppIcon :name="icon" />
    <template v-if="linked">{{ linked.prefix }}<a class="wowhead-link" :href="linked.url" target="_blank" rel="noopener">{{ linked.name }}</a>{{ linked.suffix }}</template>
    <template v-else>{{ plainText }}</template>
  </li>
</template>
