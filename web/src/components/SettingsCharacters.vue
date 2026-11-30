<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { characterRows, settingsForm } from "../ui/settings.ts";

const rows = computed(function rowsView() {
  return characterRows();
});
</script>

<template>
  <div id="character-list" class="character-list">
    <div v-for="row in rows" :key="row.slug" class="character-row"><span class="character-row-name">{{ row.name }}</span><span class="muted">{{ row.summary }}</span></div>
  </div>
  <p class="muted">Characters appear here once you've played them with the Forever Planner addon.</p>
  <div class="settings-row">
    <label for="lookahead-input">Show upgrades up to</label>
    <input id="lookahead-input" v-model="settingsForm.lookahead" type="number" min="0" max="10">
    <span class="muted">levels above you</span>
  </div>
</template>
