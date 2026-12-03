<script setup lang="ts">
import { computed } from "vue";
import type { GuideZone } from "../types.ts";
import { hasMap, zoneChoiceAttributes } from "../ui/map-target.ts";
import { pickZone } from "../ui/route-actions.ts";
import { tierColor } from "../ui/tiers.ts";
import TierBadge from "./TierBadge.vue";

const props = defineProps<{ zone: GuideZone; label: string }>();

const mapAttributes = computed(function zoneAttributes() {
  return zoneChoiceAttributes(props.zone);
});

const classes = computed(function choiceClasses() {
  const classNames = ["zone-choice", tierColor(props.zone.tier)];
  if (hasMap(mapAttributes.value)) {
    classNames.push("has-map");
  }
  return classNames.join(" ");
});

function choose(): void {
  pickZone(props.zone.name);
}
</script>

<template>
  <button type="button" :class="classes" v-bind="mapAttributes" @click="choose">
    <TierBadge :tier="zone.tier" />
    <span class="zone-choice-name">{{ zone.name }}</span>
    <span class="zone-range">{{ label }}</span>
  </button>
</template>
