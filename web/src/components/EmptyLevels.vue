<script setup lang="ts">
import { computed } from "vue";
import type { RouteLeg, Snapshot } from "../types.ts";
import { fillLevels, startEarlier } from "../ui/route-actions.ts";
import { emptyLevelsEarlyText, emptyLevelsFillers, emptyLevelsQuestion } from "../ui/route-views.ts";
import type { ZoneFiller } from "../ui/route-views.ts";
import TierBadge from "./TierBadge.vue";

const props = defineProps<{ leg: RouteLeg; index: number; nextZone: string; snapshot: Snapshot }>();

const question = computed(function emptyQuestion() {
  return emptyLevelsQuestion(props.leg);
});

const fillers = computed(function fillerChoices() {
  return emptyLevelsFillers(props.leg, props.nextZone, props.snapshot.factionType);
});

const startEarlyText = computed(function earlyText() {
  return emptyLevelsEarlyText(props.leg, props.nextZone);
});

function fillWithZone(filler: ZoneFiller): void {
  fillLevels(props.index, filler.zone.name);
}

function startNextEarlier(): void {
  startEarlier(props.index);
}
</script>

<template>
  <li class="route-gap">
    <p>{{ question }}</p>
    <button v-for="filler in fillers" :key="filler.zone.name" type="button" :class="filler.classes" @click="fillWithZone(filler)">
      <TierBadge :tier="filler.zone.tier" />{{ filler.text }}
    </button>
    <button type="button" class="route-gap-option" @click="startNextEarlier">{{ startEarlyText }}</button>
  </li>
</template>
