<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { Place } from "../questie.ts";
import { copyWaypoint, questPlaceView } from "../ui/quest-steps.ts";

const props = defineProps<{ place: Place | null }>();

const view = computed(function placeView() {
  return questPlaceView(props.place);
});

function copy(): void {
  copyWaypoint(view.value.waypoint);
}
</script>

<template>
  <div :class="view.classes" v-bind="view.mapAttributes">
    {{ view.description }}
    <template v-if="view.coordinates">
      <button type="button" class="waypoint" :title="view.waypointTitle" @click="copy">{{ view.coordinates }}</button>
    </template>
  </div>
</template>
