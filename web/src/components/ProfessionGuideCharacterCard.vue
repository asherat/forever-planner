<script setup lang="ts">
import { computed } from "vue";
import type { CharacterCard } from "../ui/profession-page.ts";
import type { ExportLine } from "../ui/shopping-export.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import ShoppingCopyButtons from "./ShoppingCopyButtons.vue";

const props = defineProps<{ card: CharacterCard; tickAllLabel: string; exportName: string; toBuy: ExportLine[]; hasToBuy: boolean }>();
const emit = defineEmits<{ toggleBought: [key: string]; toggleAll: [] }>();

const heading = computed(function cardHeading() {
  if (props.card.isYou) {
    return props.card.title + " (your crafter)";
  }
  return props.card.title;
});

const hasReceives = computed(function anyReceives() {
  return props.card.receives.length > 0;
});

const hasBuys = computed(function anyBuys() {
  return props.card.buys.length > 0;
});

const hasCrafts = computed(function anyCrafts() {
  return props.card.crafts.length > 0;
});

const hasBank = computed(function anyInBank() {
  return props.card.bank.length > 0;
});

const hasBags = computed(function anyInBags() {
  return props.card.bags.length > 0;
});

const showsCopyButtons = computed(function copyButtonsShown() {
  return props.card.isYou && props.hasToBuy;
});

function materialToggled(key: string): void {
  emit("toggleBought", key);
}

function allToggled(): void {
  emit("toggleAll");
}
</script>

<template>
  <section class="panel guide-character-card">
    <h3>{{ heading }}</h3>
    <template v-if="hasReceives">
      <p class="guide-buy-place"><strong>Get first</strong></p>
      <ul class="summary-list">
        <li v-for="line in card.receives" :key="line.key" class="guide-collect">
          <span class="guide-material-name">{{ line.quantity }} <CraftingItemLabel :item-id="line.itemId" /></span>
          <span class="muted guide-collect-places">{{ line.detail }}</span>
        </li>
      </ul>
    </template>
    <template v-if="hasBuys">
      <div class="guide-stage-prep-heading">
        <p class="guide-buy-place"><strong>Buy</strong></p>
        <button v-if="card.isYou" type="button" class="link" @click="allToggled">{{ tickAllLabel }}</button>
      </div>
      <template v-for="group in card.buyGroups" :key="group.key">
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
      <ShoppingCopyButtons v-if="showsCopyButtons" :list-name="exportName" :lines="toBuy" />
    </template>
    <template v-if="hasCrafts">
      <p class="guide-buy-place"><strong>Craft</strong></p>
      <ul class="summary-list">
        <li v-for="line in card.crafts" :key="line.key" class="guide-collect">
          <span class="guide-material-name">{{ line.quantity }} <CraftingItemLabel :item-id="line.itemId" /></span>
        </li>
      </ul>
    </template>
    <template v-for="group in card.sends" :key="group.key">
      <p class="guide-buy-place"><strong>{{ group.label }}</strong></p>
      <ul class="summary-list">
        <li v-for="line in group.lines" :key="line.key" class="guide-collect">
          <span class="guide-material-name">{{ line.quantity }} <CraftingItemLabel :item-id="line.itemId" /></span>
          <span class="muted guide-collect-places">{{ line.detail }}</span>
        </li>
      </ul>
    </template>
    <template v-if="hasBank">
      <p class="guide-buy-place"><strong>In your bank</strong></p>
      <ul class="summary-list">
        <li v-for="line in card.bank" :key="line.key" class="guide-collect">
          <span class="guide-material-name">{{ line.quantity }} <CraftingItemLabel :item-id="line.itemId" /></span>
          <span class="muted guide-collect-places">{{ line.detail }}</span>
        </li>
      </ul>
    </template>
    <template v-if="hasBags">
      <p class="guide-buy-place"><strong>In your bags</strong></p>
      <ul class="summary-list">
        <li v-for="line in card.bags" :key="line.key" class="guide-collect">
          <span class="guide-material-name">{{ line.quantity }} <CraftingItemLabel :item-id="line.itemId" /></span>
        </li>
      </ul>
    </template>
  </section>
</template>
