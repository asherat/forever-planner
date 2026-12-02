<script setup lang="ts">
import { computed } from "vue";
import { buyGroups } from "../ui/profession-stage-rows.ts";
import type { CharacterTaking, ShoppingRow, TakingRow } from "../ui/profession-stage-rows.ts";
import ClassIcon from "./ClassIcon.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import ShoppingCopyButtons from "./ShoppingCopyButtons.vue";

const props = defineProps<{ title: string; total: number; moneyBack: number; stillToBuy: number; shopping: ShoppingRow[]; otherCharacters: CharacterTaking[]; bank: TakingRow[] }>();

const emit = defineEmits<{ toggleCharacter: [name: string] }>();

function characterToggled(name: string): void {
  emit("toggleCharacter", name);
}

function toggleClasses(group: CharacterTaking): string {
  if (group.included) {
    return "guide-buy-place guide-character-name guide-character-toggle";
  }
  return "guide-buy-place guide-character-name guide-character-toggle guide-character-ignored";
}

const bankLabel = computed(function bankSummary() {
  return "In your bank (" + props.bank.length + ")";
});

const hasBank = computed(function anyInBank() {
  return props.bank.length > 0;
});

const shoppingGroups = computed(function shoppingByPlace() {
  return buyGroups(props.shopping);
});

const shoppingExport = computed(function linesToCopy() {
  return props.shopping.map(function lineOf(row) {
    return { itemId: row.itemId, quantity: row.count, fromVendor: row.fromVendor };
  });
});

const shoppingLabel = computed(function shoppingSummary() {
  return "Everything still to buy (" + props.shopping.length + ")";
});

const hasShopping = computed(function anyShopping() {
  return props.shopping.length > 0;
});

const otherCharactersLabel = computed(function otherCharactersSummary() {
  return "From your other characters (" + props.otherCharacters.length + ")";
});

const hasOtherCharacters = computed(function anyOtherCharacters() {
  return props.otherCharacters.length > 0;
});
</script>

<template>
  <aside class="crafting-summary">
    <section class="panel">
      <h2>Total</h2>
      <div class="summary-headline">{{ "Still to buy: " }}<MoneyAmount :copper="stillToBuy" /></div>
      <div class="muted">{{ "Whole plan: " }}<MoneyAmount :copper="total" /></div>
      <div v-if="moneyBack > 0" class="muted">{{ "Money back: " }}<MoneyAmount :copper="moneyBack" /></div>
      <div v-if="moneyBack > 0" class="muted">{{ "Net: " }}<MoneyAmount :copper="total - moneyBack" /></div>
    </section>
    <details v-if="hasShopping" class="panel summary-details">
      <summary>{{ shoppingLabel }}</summary>
      <template v-for="group in shoppingGroups" :key="group.key">
        <p class="muted guide-buy-place">{{ group.label }}</p>
        <ul class="summary-list">
          <li v-for="row in group.rows" :key="row.key" class="guide-shopping">
            <span class="guide-material-name">{{ row.quantity }} <CraftingItemLabel :item-id="row.itemId" /></span>
            <span v-if="row.hasPrice" class="summary-value"><MoneyAmount :copper="row.cost" /></span>
            <span v-else class="summary-value muted">no price</span>
          </li>
        </ul>
      </template>
      <ShoppingCopyButtons :list-name="title" :lines="shoppingExport" />
    </details>
    <details v-if="hasOtherCharacters" class="panel summary-details">
      <summary>{{ otherCharactersLabel }}</summary>
      <p class="muted guide-character-hint">Untick a character to leave it out of this plan: its materials aren't used and it crafts nothing for you, so the plan buys instead.</p>
      <template v-for="group in otherCharacters" :key="group.key">
        <label :class="toggleClasses(group)"><input type="checkbox" :checked="group.included" @change="characterToggled(group.character)"><ClassIcon :url="group.look.icon" /><strong :class="group.look.nameClass">{{ group.character }}</strong><span v-if="!group.included" class="muted">· ignored for this plan</span></label>
        <ul v-if="group.included" class="summary-list">
          <li v-for="row in group.rows" :key="row.key" class="guide-collect">
            <span class="guide-material-name">{{ row.quantity }} <CraftingItemLabel :item-id="row.itemId" /></span>
            <span class="muted guide-collect-places">{{ row.places }}</span>
            <span v-if="row.note" class="guide-collect-note">{{ row.note }}</span>
          </li>
        </ul>
      </template>
    </details>
    <details v-if="hasBank" class="panel summary-details">
      <summary>{{ bankLabel }}</summary>
      <ul class="summary-list">
        <li v-for="row in bank" :key="row.key" class="guide-collect">
          <span class="guide-material-name">{{ row.quantity }} <CraftingItemLabel :item-id="row.itemId" /></span>
          <span class="muted guide-collect-places">{{ row.places }}</span>
        </li>
      </ul>
    </details>
  </aside>
</template>
