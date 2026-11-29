<script setup lang="ts">
import { chooseMaterialSource } from "../ui/profession-page.ts";
import type { MaterialTreeRow, SourceOption } from "../ui/profession-page.ts";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";

defineProps<{ rows: MaterialTreeRow[] }>();

function chosen(row: MaterialTreeRow, option: SourceOption): void {
  chooseMaterialSource(row.itemId, option.source);
}
</script>

<template>
  <ul class="material-tree">
    <li v-for="row in rows" :key="row.key" :class="row.status">
      <details v-if="row.hasChildren" class="material-branch">
        <summary class="material-line">
          <span class="recipe-hover"><span class="material-count" tabindex="0">{{ row.count }}</span><ComparisonTooltip :tooltip="row.owners" extra-class="tooltip-recipe" /></span>
          <CraftingItemLabel :item-id="row.itemId" />
          <span v-if="row.fixedSource" class="muted material-fixed">{{ row.fixedSource }}</span>
          <button v-for="option in row.options" :key="option.key" type="button" :class="option.classes" @click.prevent="chosen(row, option)">{{ option.label + " " }}<MoneyAmount :copper="option.cost" /></button>
        </summary>
        <ProfessionGuideMaterialTree :rows="row.children" />
      </details>
      <div v-else class="material-line">
        <span class="recipe-hover"><span class="material-count" tabindex="0">{{ row.count }}</span><ComparisonTooltip :tooltip="row.owners" extra-class="tooltip-recipe" /></span>
        <CraftingItemLabel :item-id="row.itemId" />
        <span v-if="row.fixedSource" class="muted material-fixed">{{ row.fixedSource }}</span>
        <button v-for="option in row.options" :key="option.key" type="button" :class="option.classes" @click="chosen(row, option)">{{ option.label + " " }}<MoneyAmount :copper="option.cost" /></button>
      </div>
    </li>
  </ul>
</template>
