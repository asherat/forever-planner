<script setup lang="ts">
import { computed } from "vue";
import type { Character, Snapshot } from "../types.ts";
import type { UpgradeRow } from "../ui/upgrade-rows.ts";
import { priorityGroupView, prioritySingleView } from "../ui/priority-entry.ts";
import UpgradeOption from "./UpgradeOption.vue";
import WowheadLink from "./WowheadLink.vue";

const props = defineProps<{ options: UpgradeRow; character: Character; snapshot: Snapshot }>();

const group = computed(function groupView() {
  return priorityGroupView(props.options, props.snapshot);
});

const single = computed(function singleView() {
  return prioritySingleView(props.options, props.snapshot);
});
</script>

<template>
  <li v-if="group" class="priority">
    <h3 class="priority-heading">{{ group.label }}</h3>
    <div v-for="part in group.parts" :id="part.anchor" :key="part.anchor" class="priority-part">
      <h4 class="priority-part-heading">
        <template v-if="part.equipped">Replace <WowheadLink :item="part.equipped" /></template>
        <template v-else>{{ part.emptyText }}</template>
      </h4>
      <div class="upgrade-options">
        <UpgradeOption v-if="part.options.best" kind="best" :candidate="part.options.best" :character="character" :snapshot="snapshot" :slot-definition="part.options.slotDefinition" />
        <UpgradeOption v-if="part.options.quicker" kind="quicker" :candidate="part.options.quicker" :character="character" :snapshot="snapshot" :slot-definition="part.options.slotDefinition" />
        <UpgradeOption v-if="part.options.onTheWay" kind="onTheWay" :candidate="part.options.onTheWay" :character="character" :snapshot="snapshot" :slot-definition="part.options.slotDefinition" />
        <UpgradeOption v-for="candidate in part.options.offPath" :key="candidate.item.id" kind="offPath" :candidate="candidate" :character="character" :snapshot="snapshot" :slot-definition="part.options.slotDefinition" />
      </div>
    </div>
  </li>
  <li v-else-if="single" :id="single.anchor" class="priority">
    <h3 class="priority-heading">
      <span>{{ single.options.slotDefinition.label }}</span>
      <span v-if="single.equipped" class="priority-current muted">now <WowheadLink :item="single.equipped" /></span>
    </h3>
    <div class="upgrade-options">
      <UpgradeOption v-if="single.options.best" kind="best" :candidate="single.options.best" :character="character" :snapshot="snapshot" :slot-definition="single.options.slotDefinition" />
      <UpgradeOption v-if="single.options.quicker" kind="quicker" :candidate="single.options.quicker" :character="character" :snapshot="snapshot" :slot-definition="single.options.slotDefinition" />
      <UpgradeOption v-if="single.options.onTheWay" kind="onTheWay" :candidate="single.options.onTheWay" :character="character" :snapshot="snapshot" :slot-definition="single.options.slotDefinition" />
      <UpgradeOption v-for="candidate in single.options.offPath" :key="candidate.item.id" kind="offPath" :candidate="candidate" :character="character" :snapshot="snapshot" :slot-definition="single.options.slotDefinition" />
    </div>
  </li>
</template>
