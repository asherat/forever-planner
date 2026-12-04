<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { completedQuests } from "../sources.ts";
import { QUESTIE } from "../questie.ts";
import type { ChainStep } from "../questie.ts";
import type { Snapshot } from "../types.ts";
import { alsoAvailableSteps, chainProgressText, chainQuestTitle, chainStepsFor, firstAvailableStep, isQuestieConnected, moreStepsText } from "../ui/quest-steps.ts";
import QuestPlace from "./QuestPlace.vue";
import { state } from "../state.ts";

const props = defineProps<{ questId: number; questName: string; snapshot: Snapshot }>();

const hasQuestie = computed(function questieConnected() {
  return isQuestieConnected(state.questie);
});

const needsQuestie = computed(function questieMissing() {
  return !hasQuestie.value;
});

const steps = computed(function chainSteps(): ChainStep[] {
  return chainStepsFor(state.questie, props.questId, props.snapshot);
});

const completed = computed(function completedIds() {
  return completedQuests(props.snapshot);
});

const available = computed(function availableSteps() {
  return QUESTIE.availableSteps(steps.value, completed.value);
});

const isChainDone = computed(function chainDone() {
  return hasQuestie.value && available.value.length === 0;
});

const progress = computed(function chainProgress() {
  return chainProgressText(steps.value, completed.value);
});

const nextStep = computed(function firstAvailable() {
  return firstAvailableStep(available.value);
});

const title = computed(function questTitle() {
  return chainQuestTitle(nextStep.value, props.questName, props.questId);
});

const otherSteps = computed(function alsoAvailable() {
  return alsoAvailableSteps(available.value);
});

const moreText = computed(function moreSteps() {
  return moreStepsText(available.value);
});
</script>

<template>
  <div class="quest-step">Quest: <a class="wowhead-link" :href="title.url" target="_blank" rel="noopener">{{ title.name }}</a><span class="muted">{{ title.level }}</span></div>
  <QuestPlace v-if="nextStep" :place="nextStep.step.starter" />
  <div v-if="needsQuestie" class="muted">Connect your WoW folder to see where it starts and the rest of its chain.</div>
  <div v-else-if="isChainDone" class="quest-done">Done: you completed the whole chain.</div>
  <template v-else>
    <div v-if="progress" class="muted">{{ progress }}</div>
    <template v-for="shown in otherSteps" :key="shown.step.id">
      <div class="quest-step">Also open: <a class="wowhead-link" :href="shown.url" target="_blank" rel="noopener">{{ shown.step.name }}</a>{{ shown.level }}</div>
      <QuestPlace :place="shown.step.starter" />
    </template>
    <div v-if="moreText" class="muted">{{ moreText }}</div>
  </template>
</template>
