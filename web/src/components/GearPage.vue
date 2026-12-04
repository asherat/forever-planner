<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import GearPlan from "./GearPlan.vue";
import MissingDataNotices from "./MissingDataNotices.vue";
import NotInterested from "./NotInterested.vue";
import PlayControls from "./PlayControls.vue";
import PriorityList from "./PriorityList.vue";
import ProgramFilesHint from "./ProgramFilesHint.vue";
import RoutePanel from "./RoutePanel.vue";
import SlotColumn from "./SlotColumn.vue";
import UndoNotice from "./UndoNotice.vue";
import { MAX_LOOKAHEAD_LEVELS, selectedCharacter, state } from "../state.ts";
import { changeLookahead } from "../ui/play-controls.ts";
import { ADDON_DOWNLOAD_URL, portraitFailed } from "../ui/portrait.ts";
import { characterHeader } from "../ui/character-header.ts";
import { connectWowFolder } from "../ui/settings.ts";
import { canReadFolders } from "../ui/folder-picker.ts";

const header = computed(function headerView() {
  const character = selectedCharacter();
  if (character === null || !state.snapshots[character.slug]) {
    return null;
  }
  return characterHeader(character, state.snapshots[character.slug]);
});

function portraitMissing(): void {
  if (header.value !== null && header.value.portrait.checkUrl !== null) {
    portraitFailed(header.value.portrait.checkUrl);
  }
}

const isLoaded = computed(function characterLoaded() {
  return header.value !== null;
});

const isWaiting = computed(function nothingLoaded() {
  return header.value === null;
});

const lookahead = computed(function lookaheadLevels() {
  return String(state.settings.lookaheadLevels);
});

function lookaheadChanged(event: Event): void {
  changeLookahead((event.target as HTMLInputElement).value);
}

const routeCredit = window.ZONE_GUIDE.credit;
const addonUrl = ADDON_DOWNLOAD_URL;
const readsFolders = canReadFolders();
</script>

<template>
  <section id="welcome" class="panel" :hidden="isLoaded">
    <h1>Set up</h1>
    <ol class="setup-steps">
      <li>Get the Upgradinator addon: <a :href="addonUrl" target="_blank" rel="noopener">download it</a> and put its <code>Upgradinator</code> folder in <code>_forever_\Interface\AddOns</code>.</li>
      <li>Log in with each character you want to plan. The addon saves it a few seconds after the loading screen. Open each profession window once so it saves your recipes, and visit your bank and mailbox so it sees what's in them.</li>
      <li v-if="readsFolders"><button type="button" @click="connectWowFolder">Connect WoW folder</button> and pick your World of Warcraft folder.<ProgramFilesHint /></li>
      <li v-else>This browser can't read folders. Use Chrome or Edge.</li>
    </ol>
    <p class="muted">Later, after playing: /reload or log out, then press Refresh.</p>
  </section>

  <div class="planner-layout">
    <div class="planner-main">
      <section id="armory" class="armory character-pane" :hidden="isWaiting">
        <template v-if="header">
          <header class="pane-title">
            <img v-if="header.classIcon" class="pane-portrait" :style="header.classRingStyle" :src="header.classIcon" alt="">
            <div class="pane-name">
              <h1 id="character-name">{{ header.name }}</h1>
              <p id="character-meta">{{ header.meta }}</p>
            </div>
            <p v-if="header.saved" class="pane-saved">{{ header.saved }}</p>
          </header>
          <div id="paperdoll" class="paperdoll" :data-faction="header.faction">
            <div id="slots-left" class="slot-column slot-column-left"><SlotColumn column="left" /></div>
            <div id="character-render" :class="header.portrait.renderClass" :style="header.portrait.renderStyle" role="img" :aria-label="header.name">
              <img v-if="header.portrait.checkUrl" class="render-check" :src="header.portrait.checkUrl" alt="" @error="portraitMissing">
              <img v-if="header.portrait.classIcon" class="render-class-icon" :style="header.portrait.ringStyle" :src="header.portrait.classIcon" alt="">
            </div>
            <div id="slots-right" class="slot-column slot-column-right"><SlotColumn column="right" /></div>
            <div id="slots-bottom" class="slot-row"><SlotColumn column="bottom" /></div>
          </div>
          <div id="play-controls" class="pane-boxes"><PlayControls /></div>
        </template>
      </section>

      <section id="priorities" :hidden="isWaiting">
        <h2>What to get next</h2>
        <p class="muted">Biggest gain first, within <input id="lookahead-input" class="inline-number" type="number" min="0" :max="MAX_LOOKAHEAD_LEVELS" step="1" inputmode="numeric" aria-label="Levels above you" :value="lookahead" @change="lookaheadChanged"> levels of you. Click one to add it to your plan.</p>
        <MissingDataNotices />
        <div id="undo-notice"><UndoNotice /></div>
        <ol id="priority-list" class="priority-list"><PriorityList /></ol>
        <div id="not-interested"><NotInterested /></div>
      </section>
    </div>

    <aside id="planner-sidebar" class="planner-sidebar" :hidden="isWaiting">
      <section id="route-panel" class="route-panel panel" aria-labelledby="route-title">
        <h2 id="route-title">Leveling path</h2>
        <div id="route-content"><RoutePanel /></div>
        <p id="route-credit" class="muted route-credit">{{ routeCredit }}</p>
      </section>
      <section id="gear-plan-panel" class="gear-plan-panel panel" aria-labelledby="gear-plan-title">
        <h2 id="gear-plan-title">Your gear plan</h2>
        <div id="gear-plan"><GearPlan /></div>
      </section>
    </aside>
  </div>
</template>
