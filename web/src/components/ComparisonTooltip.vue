<script setup lang="ts">
import { computed } from "vue";
import type { Tooltip } from "../ui/upgrade-card.ts";

const props = defineProps<{ tooltip: Tooltip; extraClass: string; label?: string }>();

const classes = computed(function tooltipClasses() {
  return ("tooltip " + props.extraClass).trim();
});

const titleClasses = computed(function titleClass() {
  return "tooltip-title " + props.tooltip.titleClass;
});

function lineClass(className: string): string {
  return "tooltip-line " + className;
}

const lines = computed(function tooltipLines() {
  return props.tooltip.lines.map(function withClass(line, index) {
    return { key: index, classes: lineClass(line.className), text: line.text, iconUrl: line.iconUrl || "", name: line.name || "", nameClass: line.nameClass || "" };
  });
});
</script>

<template>
  <span :class="classes"><span v-if="label" class="tooltip-label">{{ label }}</span><span :class="titleClasses">{{ tooltip.title }}</span><span class="tooltip-subtitle">{{ tooltip.subtitle }}</span><span v-for="line in lines" :key="line.key" :class="line.classes"><img v-if="line.iconUrl" class="class-icon" :src="line.iconUrl" alt="" width="16" height="16" loading="lazy"><span v-if="line.name" :class="line.nameClass">{{ line.name }}</span>{{ line.text }}</span></span>
</template>
