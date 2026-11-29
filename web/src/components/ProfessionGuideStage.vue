<script setup lang="ts">
import type { StageRow } from "../ui/profession-page.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import ProfessionGuidePrepStep from "./ProfessionGuidePrepStep.vue";
import ProfessionGuideStep from "./ProfessionGuideStep.vue";
import RecipeSourceLines from "./RecipeSourceLines.vue";
import ShoppingCopyButtons from "./ShoppingCopyButtons.vue";

defineProps<{ stage: StageRow }>();
const emit = defineEmits<{ toggleStep: [indexes: number[]]; toggleBought: [key: string]; toggleAll: []; skipPattern: [recipeId: number] }>();

function stepToggled(indexes: number[]): void {
  emit("toggleStep", indexes);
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
    <div v-if="stage.hasLessons || stage.hasMaterials || stage.hasTaking" class="guide-stage-prep">
      <section v-if="stage.hasMaterials || stage.hasTaking" class="panel">
        <div class="guide-stage-prep-heading">
          <h3>Buy</h3>
          <button v-if="stage.hasMaterials" type="button" class="link" @click="allToggled">{{ stage.tickAllLabel }}</button>
        </div>
        <template v-for="group in stage.materialGroups" :key="group.key">
          <p class="muted guide-buy-place">{{ group.label }}</p>
          <ul class="summary-list">
            <li v-for="row in group.rows" :key="row.key" class="guide-material">
              <input :id="row.inputId" type="checkbox" :checked="row.bought" @change="materialToggled(row.key)">
              <label :for="row.inputId" class="guide-material-name">{{ row.quantity }} <CraftingItemLabel :item-id="row.itemId" /></label>
              <span v-if="row.hasPrice" class="summary-value"><MoneyAmount :copper="row.cost" /></span>
              <span v-else class="summary-value muted">no price</span>
            </li>
          </ul>
        </template>
        <ShoppingCopyButtons v-if="stage.hasToBuy" :list-name="stage.exportName" :lines="stage.toBuy" />
        <template v-if="stage.hasTaking">
          <h3 class="guide-stage-taking">From your characters</h3>
          <template v-for="group in stage.characterGroups" :key="group.key">
            <p class="guide-buy-place"><strong>{{ group.character }}</strong></p>
            <ul class="summary-list">
              <li v-for="row in group.rows" :key="row.key" class="guide-collect">
                <span class="guide-material-name">{{ row.quantity }} <CraftingItemLabel :item-id="row.itemId" /></span>
                <span class="muted guide-collect-places">{{ row.places }}</span>
                <span v-if="row.note" class="guide-collect-note">{{ row.note }}</span>
              </li>
            </ul>
          </template>
          <template v-if="stage.hasBank">
            <p class="guide-buy-place"><strong>In your bank</strong></p>
            <ul class="summary-list">
              <li v-for="row in stage.bank" :key="row.key" class="guide-collect">
                <span class="guide-material-name">{{ row.quantity }} <CraftingItemLabel :item-id="row.itemId" /></span>
                <span class="muted guide-collect-places">{{ row.places }}</span>
              </li>
            </ul>
          </template>
        </template>
      </section>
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
        <ProfessionGuidePrepStep v-for="prep in row.prep" :key="prep.key" :prep="prep" />
        <ProfessionGuideStep :step="row.step" :from="row.from" :color-classes="row.colorClasses" :color-text="row.colorText" :done="row.done" :craft-first="row.craftFirst" :keep="row.keep" :uses="row.uses" :cooldown="row.cooldown" :recipe="row.recipe" :tools="row.tools" @toggle="stepToggled(row.indexes)" />
      </template>
    </ol>
  </section>
</template>
