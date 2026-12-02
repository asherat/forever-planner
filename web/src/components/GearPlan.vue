<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { selectedCharacter, state } from "../state.ts";
import { addBestUpgrades, craftAllHref, craftedPlanItemIds, emptiedPlan, emptyPlan, planCost, planGroups, undoEmptyPlan } from "../ui/gear-plan.ts";
import MoneyAmount from "./MoneyAmount.vue";
import PlanEntry from "./PlanEntry.vue";

const view = computed(function planView() {
  const character = selectedCharacter();
  if (character === null || !state.snapshots[character.slug]) {
    return null;
  }
  const snapshot = state.snapshots[character.slug];
  const groups = planGroups(character, snapshot);
  const craftAll = craftAllHref(craftedPlanItemIds(character, snapshot));
  return {
    snapshot: snapshot,
    isEmpty: groups.length === 0,
    hasPicks: groups.length > 0,
    hasUpgrades: state.upgradeOptions.length > 0,
    cost: planCost(groups, snapshot),
    groups: groups.map(function withCraftLink(group) {
      return { key: group.key, title: group.title, entries: group.entries, showsCraftAll: group.key === "craft", craftAll: craftAll };
    })
  };
});

const canUndoEmpty = computed(function emptiedRecently() {
  return emptiedPlan.value !== null;
});
</script>

<template>
  <template v-if="view">
    <p v-if="canUndoEmpty" class="undo-notice" role="status">Emptied your gear plan. <button type="button" class="link" @click="undoEmptyPlan">Undo</button></p>
    <template v-if="view.isEmpty">
      <p class="muted">Click the upgrades you want on the left. They show up here, grouped by where to get them along your leveling path.</p>
      <button v-if="view.hasUpgrades" type="button" class="primary" @click="addBestUpgrades">Add the best upgrade for every slot</button>
    </template>
    <p v-if="view.cost" class="plan-cost">
      <span>{{ "Buying it all: " }}<MoneyAmount :copper="view.cost.total" /></span>
      <span v-if="view.cost.money !== null" :class="view.cost.moneyClass">{{ "you have " }}<MoneyAmount :copper="view.cost.money" /></span>
    </p>
    <section v-for="group in view.groups" :key="group.key" class="plan-group">
      <h3 class="plan-group-title">{{ group.title }}</h3>
      <ol class="plan-entries">
        <PlanEntry v-for="entry in group.entries" :key="entry.key" :entry="entry" :snapshot="view.snapshot" />
      </ol>
      <a v-if="group.showsCraftAll" class="button-link primary" :href="group.craftAll">Craft all</a>
    </section>
    <div v-if="view.hasPicks"><button type="button" class="link" @click="emptyPlan">Empty the plan</button></div>
  </template>
</template>
