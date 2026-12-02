<script setup lang="ts">
import { computed } from "vue";
import type { Character, Snapshot } from "../types.ts";
import type { PairedUpgradeRow, SlotUpgradeRow, UpgradeRow } from "../ui/upgrade-rows.ts";
import UpgradeOption from "./UpgradeOption.vue";
import WowheadLink from "./WowheadLink.vue";

const props = defineProps<{ options: UpgradeRow; character: Character; snapshot: Snapshot }>();

function isGroup(options: UpgradeRow): options is PairedUpgradeRow {
  return "group" in options;
}

function partView(part: SlotUpgradeRow) {
  const equipped = props.snapshot.equipment[part.slotDefinition.key];
  return {
    options: part,
    anchor: "upgrade-" + part.slotDefinition.key,
    equipped: equipped || null,
    emptyText: "Fill your empty " + part.slotDefinition.label.toLowerCase() + " slot"
  };
}

const group = computed(function groupView() {
  if (!isGroup(props.options)) {
    return null;
  }
  return { label: props.options.slotDefinition.groupLabel, parts: props.options.parts.map(partView) };
});

const single = computed(function singleView() {
  if (isGroup(props.options)) {
    return null;
  }
  return partView(props.options);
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
