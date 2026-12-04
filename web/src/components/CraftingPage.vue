<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { aggregatePlans } from "../crafting-plan.ts";
import { crafting } from "../ui/crafting-settings.ts";
import { craftingGroups, plannedList, recipesToLearnCost, shareMaterials } from "../ui/crafting-page.ts";
import CraftingItemSearch from "./CraftingItemSearch.vue";
import DataStatusChip from "./DataStatusChip.vue";
import CraftingEntry from "./CraftingEntry.vue";
import CraftingSummary from "./CraftingSummary.vue";

const plans = computed(function currentPlans() {
  return plannedList();
});

const groups = computed(function listGroups() {
  return craftingGroups(plans.value);
});

const boughtRows = computed(function boughtPlans() {
  return groups.value.readyMade;
});

const craftedRows = computed(function craftedPlans() {
  return groups.value.toCraft;
});

const hasBought = computed(function anyBought() {
  return boughtRows.value.length > 0;
});

const hasCrafted = computed(function anyCrafted() {
  return craftedRows.value.length > 0;
});

const sharing = computed(function sharingView() {
  return { isShared: crafting.list.sharesMaterials, isLocked: !crafting.list.useInventory };
});

function sharingToggled(event: Event): void {
  shareMaterials((event.target as HTMLInputElement).checked);
}

const totals = computed(function planTotals() {
  return aggregatePlans(plans.value);
});

const learning = computed(function recipesToLearn() {
  return recipesToLearnCost(plans.value);
});

const hasPlans = computed(function anyPlans() {
  return plans.value.length > 0;
});

</script>

<template>
  <header class="page-heading">
    <h1>Crafting</h1>
    <DataStatusChip id="crafting-data-status" />
  </header>

  <section class="crafting-add">
    <label for="crafting-search">Add something to craft</label>
    <CraftingItemSearch />
  </section>

  <section class="crafting-layout">
    <div class="crafting-list-column">
      <h2>Your crafting list</h2>
      <div id="crafting-empty" class="panel muted" :hidden="hasPlans">Nothing here yet. Add an item above, or pick crafted upgrades on the gear page and press "Craft all" in your gear plan.</div>
      <template v-if="hasBought">
        <h3 class="crafting-group-title">No crafting needed: buy it or use what you have</h3>
        <ol class="crafting-list">
          <CraftingEntry v-for="row in boughtRows" :key="row.key" :plan="row.plan" :index="row.index" :move-up="null" :move-down="null" />
        </ol>
      </template>
      <template v-if="hasCrafted">
        <h3 v-if="hasBought" class="crafting-group-title">To craft</h3>
        <label class="checkbox-line crafting-share"><input type="checkbox" :checked="sharing.isShared" :disabled="sharing.isLocked" @change="sharingToggled"> Use my materials in list order: the first craft takes them, the next ones get what's left. Reorder with ↑ ↓.</label>
        <ol id="crafting-list" class="crafting-list">
          <CraftingEntry v-for="row in craftedRows" :key="row.key" :plan="row.plan" :index="row.index" :move-up="row.moveUp" :move-down="row.moveDown" />
        </ol>
      </template>
    </div>
    <CraftingSummary :totals="totals" :learning="learning" />
  </section>
</template>
