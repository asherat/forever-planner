<script setup lang="ts">
import { computed } from "vue";
import type { PendingGap } from "../route.ts";
import type { RouteLeg, Snapshot } from "../types.ts";
import { cancelGap, closeGap } from "../ui/route-actions.ts";
import { gapEarlyStartText, gapFillerChoices, gapQuestionText, stayInZoneText } from "../ui/route-views.ts";
import type { ZoneFiller } from "../ui/route-views.ts";
import TierBadge from "./TierBadge.vue";

const props = defineProps<{ gap: PendingGap; legs: RouteLeg[]; snapshot: Snapshot }>();

const question = computed(function gapQuestion() {
  return gapQuestionText(props.gap);
});

const stayText = computed(function stayLabel() {
  return stayInZoneText(props.gap, props.legs);
});

const fillers = computed(function gapFillers() {
  return gapFillerChoices(props.gap, props.snapshot.factionType);
});

const earlyText = computed(function startEarlyLabel() {
  return gapEarlyStartText(props.gap);
});

function fillWithZone(filler: ZoneFiller): void {
  closeGap("fill", filler.zone.name);
}

function stay(): void {
  closeGap("stay", undefined);
}

function startEarly(): void {
  closeGap("early", undefined);
}
</script>

<template>
  <div class="route-gap">
    <p>{{ question }}</p>
    <button v-if="stayText" type="button" class="route-gap-option" @click="stay">{{ stayText }}</button>
    <button v-for="filler in fillers" :key="filler.zone.name" type="button" :class="filler.classes" @click="fillWithZone(filler)">
      <TierBadge :tier="filler.zone.tier" />{{ filler.text }}
    </button>
    <button type="button" class="route-gap-option" @click="startEarly">{{ earlyText }}</button>
    <button type="button" class="link" @click="cancelGap">Cancel</button>
  </div>
</template>
