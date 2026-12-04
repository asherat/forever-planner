<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { Place } from "../questie.ts";
import type { MapAttributes } from "../ui/map-target.ts";
import { copyWaypoint, questPlaceClasses, questPlaceCoordinates, questPlaceMapAttributes, questPlaceText, questPlaceWaypoint } from "../ui/quest-steps.ts";

const props = defineProps<{ place: Place | null }>();

const description = computed(function placeText() {
  return questPlaceText(props.place);
});

const mapAttributes = computed(function placeMap(): MapAttributes {
  return questPlaceMapAttributes(props.place);
});

const classes = computed(function placeClasses() {
  return questPlaceClasses(mapAttributes.value);
});

const waypoint = computed(function waypointCommand() {
  return questPlaceWaypoint(props.place);
});

const coordinates = computed(function coordinateText() {
  return questPlaceCoordinates(props.place);
});

const waypointTitle = computed(function waypointHint() {
  return "Copy " + waypoint.value + " for Questie or TomTom";
});

function copy(): void {
  copyWaypoint(waypoint.value);
}
</script>

<template>
  <div :class="classes" v-bind="mapAttributes">
    {{ description }}
    <template v-if="coordinates">
      <button type="button" class="waypoint" :title="waypointTitle" @click="copy">{{ coordinates }}</button>
    </template>
  </div>
</template>
