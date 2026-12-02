<script setup lang="ts">
import { computed, ref } from "vue";
import "../legacy.ts";
import { craftingItem } from "../crafting-plan.ts";
import type { Item } from "../types.ts";
import { addByName, addItem, searchSuggestions } from "../ui/crafting-page.ts";
import type { SearchSuggestion } from "../ui/crafting-page.ts";
import { loadItemData } from "../ui/item-data.ts";
import { craftedItemTooltip } from "../ui/item-tooltip.ts";
import AppIcon from "./AppIcon.vue";
import ComparisonTooltip from "./ComparisonTooltip.vue";
import ItemIcon from "./ItemIcon.vue";

const text = ref("");
const quantity = ref("1");
const chosen = ref<SearchSuggestion | null>(null);
const highlighted = ref(-1);
const isOpen = ref(false);
const pointed = ref(-1);

const suggestions = computed(function suggestionList() {
  return searchSuggestions(text.value);
});

const showsList = computed(function listShown() {
  return isOpen.value && chosen.value === null && suggestions.value.length > 0;
});

const chosenItem = computed(function chosenIcon() {
  if (chosen.value === null) {
    return null;
  }
  return craftingItem(chosen.value.itemId) as unknown as Item;
});

const iconClasses = computed(function iconClass() {
  if (chosenItem.value !== null) {
    return "item-search-icon is-chosen";
  }
  return "item-search-icon";
});

const pointedTooltip = computed(function pointedStats() {
  if (!showsList.value || pointed.value < 0 || pointed.value >= suggestions.value.length) {
    return null;
  }
  return craftedItemTooltip(suggestions.value[pointed.value].itemId);
});

const activeOption = computed(function activeId() {
  if (!showsList.value || highlighted.value < 0) {
    return undefined;
  }
  return optionId(highlighted.value);
});

function optionId(index: number): string {
  return "crafting-search-option-" + index;
}

function optionClasses(index: number): string {
  if (index === highlighted.value) {
    return "item-search-option is-highlighted";
  }
  return "item-search-option";
}

function iconOf(suggestion: SearchSuggestion): Item {
  return craftingItem(suggestion.itemId) as unknown as Item;
}

function typed(event: Event): void {
  text.value = (event.target as HTMLInputElement).value;
  chosen.value = null;
  highlighted.value = -1;
  pointed.value = -1;
  isOpen.value = true;
}

function pointAt(index: number): void {
  pointed.value = index;
  loadItemData();
}

function choose(suggestion: SearchSuggestion): void {
  chosen.value = suggestion;
  text.value = suggestion.name;
  isOpen.value = false;
}

function reset(): void {
  text.value = "";
  chosen.value = null;
  highlighted.value = -1;
  isOpen.value = false;
}

function add(): void {
  if (chosen.value !== null) {
    addItem(chosen.value.itemId, String(quantity.value));
    reset();
    return;
  }
  if (addByName(text.value, String(quantity.value))) {
    reset();
  }
}

function moveHighlight(step: number): void {
  if (suggestions.value.length === 0) {
    return;
  }
  isOpen.value = true;
  highlighted.value = Math.min(suggestions.value.length - 1, Math.max(0, highlighted.value + step));
  pointAt(highlighted.value);
}

function keyPressed(event: KeyboardEvent): void {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    moveHighlight(1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    moveHighlight(-1);
  } else if (event.key === "Escape") {
    isOpen.value = false;
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (showsList.value && highlighted.value >= 0) {
      choose(suggestions.value[highlighted.value]);
    }
    add();
  }
}

function closed(): void {
  isOpen.value = false;
}
</script>

<template>
  <div class="item-search">
    <span :class="iconClasses"><ItemIcon v-if="chosenItem" :item="chosenItem" size="icon-small" /><AppIcon v-else name="search" /></span>
    <div class="item-search-field">
      <input id="crafting-search" :value="text" type="text" role="combobox" aria-autocomplete="list" aria-controls="crafting-search-list" :aria-expanded="showsList" :aria-activedescendant="activeOption" placeholder="Type an item name" autocomplete="off" @input="typed" @keydown="keyPressed" @blur="closed">
      <ul v-if="showsList" id="crafting-search-list" class="item-search-list" role="listbox" aria-label="Craftable items">
        <li v-for="(suggestion, index) in suggestions" :id="optionId(index)" :key="suggestion.itemId" :class="optionClasses(index)" role="option" :aria-selected="index === highlighted" @mouseenter="pointAt(index)" @mousedown.prevent="choose(suggestion)">
          <ItemIcon :item="iconOf(suggestion)" size="icon-tiny" />
          <span :class="suggestion.qualityClass">{{ suggestion.before }}<b>{{ suggestion.match }}</b>{{ suggestion.after }}</span>
          <span class="item-search-profession">{{ suggestion.professions }}</span>
        </li>
      </ul>
      <div v-if="pointedTooltip" class="item-search-tooltip" aria-hidden="true"><ComparisonTooltip :tooltip="pointedTooltip" extra-class="tooltip-comparison" /></div>
    </div>
    <input id="crafting-search-quantity" v-model="quantity" type="number" min="1" aria-label="Quantity">
    <button id="crafting-add-button" type="button" class="primary" @click="add">Add</button>
  </div>
</template>
