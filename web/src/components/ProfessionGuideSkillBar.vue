<script setup lang="ts">
import { computed } from "vue";
import type { SkillBar } from "../ui/profession-step-rows.ts";

const props = defineProps<{ bar: SkillBar }>();

const barStyle = computed(function barBackground() {
  return { background: props.bar.background };
});
</script>

<template>
  <span class="recipe-hover skill-bar-hover" tabindex="0">
    <span class="skill-bar" :style="barStyle" role="img" :aria-label="bar.title"></span>
    <span class="tooltip tooltip-skill">
      <span class="tooltip-title">{{ bar.name }}</span>
      <span v-for="range in bar.ranges" :key="range.key" :class="range.classes"><span :class="range.dotClasses"></span><span>{{ range.name }}</span><span>{{ range.range }}</span></span>
      <span v-if="bar.sureText" class="tooltip-subtitle skill-range-sure">{{ bar.sureText }}</span>
    </span>
  </span>
</template>
