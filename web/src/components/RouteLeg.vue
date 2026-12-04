<script setup lang="ts">
import { computed } from "vue";
import { guideZone, MAX_CHARACTER_LEVEL } from "../route.ts";
import type { RouteLeg, Snapshot } from "../types.ts";
import type { MapAttributes } from "../ui/map-target.ts";
import { changeLegEnd, removeZone } from "../ui/route-actions.ts";
import { routeLegClasses, routeLegMapAttributes, routeLegTier, routeLegWarnings, routeZoneLabelClasses, routeZoneTabIndex } from "../ui/route-views.ts";
import TierBadge from "./TierBadge.vue";

const props = defineProps<{ leg: RouteLeg; index: number; snapshot: Snapshot }>();

const zone = computed(function legZone() {
  return guideZone(props.leg.zone);
});

const tier = computed(function legTier() {
  return routeLegTier(zone.value);
});

const classes = computed(function legClasses() {
  return routeLegClasses(props.leg, tier.value, props.snapshot.level);
});

const mapAttributes = computed(function legMapAttributes(): MapAttributes {
  return routeLegMapAttributes(zone.value);
});

const zoneClasses = computed(function zoneLabelClasses() {
  return routeZoneLabelClasses(mapAttributes.value);
});

const focusable = computed(function zoneTabIndex() {
  return routeZoneTabIndex(zone.value);
});

const lowestEnd = computed(function minimumEnd() {
  return props.leg.fromLevel + 1;
});

const inputId = computed(function endInputId() {
  return "route-end-" + props.index;
});

const endLabel = computed(function endAriaLabel() {
  return "Leave " + props.leg.zone + " at level";
});

const warnings = computed(function legWarnings() {
  return routeLegWarnings(props.leg, zone.value);
});

function remove(): void {
  removeZone(props.index);
}

function changeEnd(event: Event): void {
  changeLegEnd(props.index, (event.target as HTMLInputElement).value);
}
</script>

<template>
  <li :class="classes">
    <div class="route-leg-header">
      <TierBadge :tier="tier" />
      <span :class="zoneClasses" v-bind="mapAttributes" :tabindex="focusable">{{ leg.zone }}</span>
      <button type="button" class="link route-remove" @click="remove">Remove</button>
    </div>
    <div class="route-leg-levels">
      Level {{ leg.fromLevel }} to
      <input :id="inputId" class="route-end" type="number" :min="lowestEnd" :max="MAX_CHARACTER_LEVEL" :value="leg.toLevel" :aria-label="endLabel" @change="changeEnd">
      <span v-for="warning in warnings" :key="warning" class="route-warning">{{ warning }}</span>
    </div>
  </li>
</template>
