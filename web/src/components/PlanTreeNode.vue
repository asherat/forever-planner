<script setup lang="ts">
import { computed } from "vue";
import type { PlanNode } from "../crafting-plan.ts";
import { chooseMode, planTreeNodeView } from "../ui/crafting-page.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";
import MoneyAmount from "./MoneyAmount.vue";
import MoneyOrUnknown from "./MoneyOrUnknown.vue";

const props = defineProps<{ node: PlanNode }>();

const view = computed(function nodeView() {
  return planTreeNodeView(props.node);
});
</script>

<template>
  <li class="tree-node">
    <div class="tree-row">
      <span class="tree-name"><CraftingItemLabel :item-id="node.itemId" /><span class="tree-quantity">{{ view.quantity }}</span></span>
      <span class="mode-buttons"><button v-for="choice in view.choices" :key="choice.mode" class="mode-button" type="button" :aria-pressed="choice.pressed" @click="chooseMode(node.itemId, choice.mode)"><svg viewBox="0 0 24 24" class="mode-icon" aria-hidden="true"><path :d="choice.iconPath" /></svg>{{ choice.label }}<span class="mode-value"><MoneyAmount v-if="choice.showsMoney" :copper="choice.copper" /><template v-else>{{ choice.text }}</template></span></button></span>
      <MoneyOrUnknown :copper="node.cost" :missing="node.missingPrice" />
    </div>
    <div class="tree-explanation muted">{{ view.explanation }}</div>
    <ul v-if="view.hasChildren" class="tree-children">
      <PlanTreeNode v-for="child in view.children" :key="child.key" :node="child.node" />
    </ul>
  </li>
</template>
