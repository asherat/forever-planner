<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { routeEditor, shownZoneSuggestions } from "../route.ts";
import type { RouteLeg } from "../types.ts";
import { toggleAllZones } from "../ui/route-actions.ts";
import { currentRoutePanel, laterZoneChoices, nextZoneQuestion, readyZoneChoices, routeLegRows, routePanelEnd, routePanelLegs, routePathStatus, routeZoneSuggestions, showsZoneToggle, zoneToggleText } from "../ui/route-views.ts";
import type { RoutePanelState, ZoneSuggestions } from "../ui/route-views.ts";
import EmptyLevels from "./EmptyLevels.vue";
import GapResolver from "./GapResolver.vue";
import RouteLegView from "./RouteLeg.vue";
import ZoneChoice from "./ZoneChoice.vue";

const panel = computed(function currentCharacter(): RoutePanelState | null {
  return currentRoutePanel();
});

const legs = computed(function panelLegs(): RouteLeg[] {
  return routePanelLegs(panel.value);
});

const rows = computed(function legRows() {
  return routeLegRows(legs.value);
});

const pendingGap = computed(function gap() {
  return routeEditor.pendingGap;
});

const endLevel = computed(function pathEnd() {
  return routePanelEnd(panel.value);
});

const pathStatus = computed(function statusOfPath() {
  return routePathStatus(endLevel.value, legs.value);
});

const hasEmptyLevels = computed(function emptyLevelsLeft() {
  return pathStatus.value === "empty-levels";
});

const isDone = computed(function pathDone() {
  return pathStatus.value === "done";
});

const question = computed(function nextQuestion() {
  return nextZoneQuestion(legs.value, endLevel.value);
});

const suggestions = computed(function zoneSuggestions(): ZoneSuggestions {
  return routeZoneSuggestions(panel.value, legs.value, endLevel.value);
});

const showAll = computed(function allZonesShown() {
  return routeEditor.showAllZones;
});

const shown = computed(function shownSuggestions() {
  return shownZoneSuggestions(suggestions.value, showAll.value);
});

const readyChoices = computed(function readyWithLabels() {
  return readyZoneChoices(shown.value.ready);
});

const laterChoices = computed(function laterWithLabels() {
  return laterZoneChoices(shown.value.later);
});

const toggleText = computed(function toggleLabel() {
  return zoneToggleText(showAll.value, shown.value.hiddenCount);
});

const showToggle = computed(function toggleShown() {
  return showsZoneToggle(showAll.value, shown.value.hiddenCount);
});
</script>

<template>
  <template v-if="panel">
    <ol v-if="rows.length" class="route-legs">
      <template v-for="row in rows" :key="row.key">
        <EmptyLevels v-if="row.isEmpty" :leg="row.leg" :index="row.index" :next-zone="row.nextZone" :snapshot="panel.snapshot" />
        <RouteLegView v-else :leg="row.leg" :index="row.index" :snapshot="panel.snapshot" />
      </template>
    </ol>
    <GapResolver v-if="pendingGap" :gap="pendingGap" :legs="legs" :snapshot="panel.snapshot" />
    <p v-else-if="hasEmptyLevels" class="route-warning">Your path has empty levels. Choose where to level for them above.</p>
    <p v-else-if="isDone" class="route-done">Your path reaches level 60.</p>
    <template v-else>
      <h3 class="route-question">{{ question }}</h3>
      <div class="zone-choices">
        <ZoneChoice v-for="choice in readyChoices" :key="choice.zone.name" :zone="choice.zone" :label="choice.label" />
        <div v-if="laterChoices.length" class="zone-separator">Needs a filler zone first</div>
        <ZoneChoice v-for="choice in laterChoices" :key="choice.zone.name" :zone="choice.zone" :label="choice.label" />
      </div>
      <button v-if="showToggle" type="button" class="link" @click="toggleAllZones">{{ toggleText }}</button>
    </template>
  </template>
</template>
