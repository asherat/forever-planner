<script setup lang="ts">
import { computed } from "vue";
import type { GuideZone } from "../types.ts";
import { zoneChoiceAttributes } from "../ui/map-target.ts";
import { pickZone } from "../ui/route-actions.ts";
import { zoneChoiceClasses } from "../ui/route-views.ts";
import TierBadge from "./TierBadge.vue";

const props = defineProps<{ zone: GuideZone; label: string }>();

const mapAttributes = computed(function zoneAttributes() {
  return zoneChoiceAttributes(props.zone);
});

const classes = computed(function choiceClasses() {
  return zoneChoiceClasses(props.zone, mapAttributes.value);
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
