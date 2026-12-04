<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import type { PlanTotals } from "../crafting-plan.ts";
import { craftingSummaryView, includeCharacter, useInventory } from "../ui/crafting-page.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import MoneyOrUnknown from "./MoneyOrUnknown.vue";
import ShoppingCopyButtons from "./ShoppingCopyButtons.vue";

const props = defineProps<{ totals: PlanTotals; learning: number }>();

const view = computed(function summaryView() {
  return craftingSummaryView(props.totals, props.learning);
});

function inventoryToggled(event: Event): void {
  useInventory((event.target as HTMLInputElement).checked);
}

function characterToggled(name: string, event: Event): void {
  includeCharacter(name, (event.target as HTMLInputElement).checked);
}
</script>

<template>
  <aside class="crafting-summary">
    <section class="panel">
      <h2>Total</h2>
      <div id="crafting-total">{{ "Gold you'll spend: " }}<MoneyOrUnknown :copper="totals.total" :missing="totals.missing" /></div>
      <div v-if="view.hasLearning" class="muted">{{ "Plus recipes to learn: " }}<MoneyAmount :copper="learning" /></div>
    </section>
    <section class="panel">
      <h2>Shopping list</h2>
      <ul id="shopping-list" class="summary-list">
        <li v-if="view.hasNoShopping" class="muted">Nothing to buy.</li>
        <li v-for="line in view.shopping" :key="line.key" class="summary-row"><span class="summary-label"><CraftingItemLabel :item-id="line.itemId" />{{ line.quantity }}</span><span v-if="line.hasPrice" class="summary-value"><MoneyAmount :copper="line.cost" />{{ line.where }}</span><span v-else class="muted">no price</span></li>
      </ul>
      <ShoppingCopyButtons v-if="view.hasShopping" list-name="Forever crafting" :lines="view.shoppingExport" />
    </section>
    <section v-if="view.hasTaking" class="panel">
      <h2>Take from your characters</h2>
      <ul id="take-list" class="summary-list">
        <li v-for="line in view.taking" :key="line.key" class="summary-row"><span class="summary-label"><CraftingItemLabel :item-id="line.itemId" />{{ line.count }}</span><span class="summary-value muted">{{ line.places }}</span></li>
      </ul>
    </section>
    <section v-if="view.hasCrafters" class="panel">
      <h2>Who can craft</h2>
      <ul id="crafter-list" class="summary-list">
        <li v-for="row in view.crafters" :key="row.profession" class="summary-row"><span class="summary-label">{{ row.profession }}</span><span :class="row.classes">{{ row.names }}</span></li>
      </ul>
    </section>
    <section class="panel">
      <h2>Options</h2>
      <label class="checkbox-line"><input id="use-inventory" type="checkbox" :checked="view.useInventory" @change="inventoryToggled"> Use materials my characters have</label>
      <div id="inventory-characters">
        <p v-if="view.missingInventoryText" class="muted">{{ view.missingInventoryText }}</p>
        <template v-for="row in view.inventoryCharacters" :key="row.key"><label class="checkbox-line"><input type="checkbox" :checked="row.included" :disabled="view.isLocked" @change="characterToggled(row.name, $event)">{{ row.label }}<MoneyAmount :copper="row.money" /></label></template>
      </div>
    </section>
  </aside>
</template>
