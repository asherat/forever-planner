<script setup lang="ts">
import { computed } from "vue";
import type { StageRow } from "../ui/profession-page.ts";
import type { PrepTick } from "../types.ts";
import MoneyAmount from "./MoneyAmount.vue";
import ProfessionGuideCharacterCard from "./ProfessionGuideCharacterCard.vue";
import ProfessionGuidePrepStep from "./ProfessionGuidePrepStep.vue";
import ProfessionGuideStep from "./ProfessionGuideStep.vue";
import RecipeSourceLines from "./RecipeSourceLines.vue";

const props = defineProps<{ stage: StageRow }>();

const hasPreparation = computed(function preparationShown() {
  return props.stage.hasLessons || props.stage.cards.length > 0;
});
const emit = defineEmits<{ toggleStep: [indexes: number[]]; togglePrep: [tick: PrepTick]; toggleBought: [key: string]; toggleAll: []; skipPattern: [recipeId: number] }>();

function stepToggled(indexes: number[]): void {
  emit("toggleStep", indexes);
}

function prepToggled(tick: PrepTick): void {
  emit("togglePrep", tick);
}

function materialToggled(key: string): void {
  emit("toggleBought", key);
}

function allToggled(): void {
  emit("toggleAll");
}

function patternSkipped(recipeId: number): void {
  emit("skipPattern", recipeId);
}
</script>

<template>
  <section class="guide-stage">
    <header class="guide-stage-header">
      <h2>{{ stage.title }}</h2>
      <span class="guide-stage-cost">{{ "Cost " }}<MoneyAmount :copper="stage.cost" /><span class="muted">{{ " · running total " }}<MoneyAmount :copper="stage.runningTotal" /></span></span>
    </header>
    <div v-if="stage.training" class="guide-stage-training">
      <p>{{ stage.training }}</p>
      <RecipeSourceLines v-if="stage.trainers" :source="stage.trainers" />
    </div>
    <div v-if="hasPreparation" class="guide-stage-prep">
      <ProfessionGuideCharacterCard v-for="card in stage.cards" :key="card.key" :card="card" :tick-all-label="stage.tickAllLabel" :export-name="stage.exportName" :to-buy="stage.toBuy" :has-to-buy="stage.hasToBuy" @toggle-bought="materialToggled" @toggle-all="allToggled" />
      <section v-if="stage.hasLessons" class="panel">
        <h3>Learn</h3>
        <ul class="summary-list">
          <li v-if="stage.trainerLessons" class="summary-row">
            <span><span class="muted">{{ "At the trainer: " }}</span>{{ stage.trainerLessons }}</span>
            <RecipeSourceLines v-if="stage.lessonTrainers" :source="stage.lessonTrainers" />
          </li>
          <li v-for="lesson in stage.lessons" :key="lesson.key" class="summary-row">
            <span><strong>{{ lesson.name }}</strong><span class="muted">{{ " · " + lesson.where }}<template v-if="lesson.hasCost">{{ " · about " }}<MoneyAmount :copper="lesson.cost" /></template></span></span>
            <RecipeSourceLines :source="lesson.source" />
            <span><button type="button" class="link" @click="patternSkipped(lesson.key)">Skip this pattern</button></span>
          </li>
        </ul>
      </section>
    </div>
    <ol class="crafting-list guide-steps">
      <template v-for="row in stage.steps" :key="row.key">
        <ProfessionGuidePrepStep v-for="prep in row.prep" :key="prep.key" :prep="prep" @toggle="prepToggled(prep.tick)" />
        <ProfessionGuideStep :step="row.step" :from="row.from" :bar="row.bar" :done="row.done" :craft-first="row.craftFirst" :keep="row.keep" :uses="row.uses" :cooldown="row.cooldown" :recipe="row.recipe" :tools="row.tools" :material-tree="row.materialTree" @toggle="stepToggled(row.indexes)" />
      </template>
    </ol>
  </section>
</template>
