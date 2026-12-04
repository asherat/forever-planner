<script setup lang="ts">
import { computed } from "vue";
import "../legacy.ts";
import { slotColumnView } from "../ui/paper-doll-slot.ts";
import PaperDollSlot from "./PaperDollSlot.vue";

const props = defineProps<{ column: string }>();

const view = computed(function columnView() {
  return slotColumnView(props.column);
});
</script>

<template>
  <template v-if="view">
    <PaperDollSlot v-for="slot in view.slots" :key="slot.slotDefinition.key" :slot-definition="slot.slotDefinition" :snapshot="view.snapshot" :character="view.character" :options="slot.options" />
  </template>
</template>
