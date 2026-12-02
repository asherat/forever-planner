<script setup lang="ts">
import { COMPARED_RANGES } from "../ui/profession-comparison.ts";
import type { ComparisonRow } from "../ui/profession-comparison.ts";
import MoneyAmount from "./MoneyAmount.vue";

defineProps<{ rows: ComparisonRow[]; place: string }>();
const emit = defineEmits<{ choose: [profession: string] }>();

function chosen(profession: string): void {
  emit("choose", profession);
}
</script>

<template>
  <section class="panel guide-comparison">
    <h2>What each primary profession costs to level</h2>
    <p class="muted">For a new character: from scratch, crafting only in that profession, no Legacy perks. Today's prices on the {{ place }} auction house, minus the money back for what you make, cheapest to 300 first. Cooking and First Aid aren't listed: they give no legacy points.</p>
    <div class="guide-comparison-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Profession</th>
            <th v-for="range in COMPARED_RANGES" :key="range" scope="col">{{ range }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key">
            <th scope="row">
              <button v-if="row.choosable" type="button" class="link" @click="chosen(row.name)">{{ row.name }}</button>
              <span v-else>{{ row.name }}</span>
            </th>
            <td v-for="cell in row.cells" :key="cell.key">
              <span v-if="cell.earns" class="verdict-good">{{ "+" }}<MoneyAmount :copper="cell.copper" />{{ " back" }}</span>
              <MoneyAmount v-else-if="cell.hasCost" :copper="cell.copper" />
              <span v-else class="muted">no prices</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
