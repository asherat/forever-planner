<script setup lang="ts">
import type { MaterialTreeRow } from "../ui/profession-page.ts";
import ProfessionGuideMaterialRow from "./ProfessionGuideMaterialRow.vue";

defineProps<{ rows: MaterialTreeRow[] }>();
</script>

<template>
  <ul class="material-tree material-tree-root">
    <ProfessionGuideMaterialRow v-for="row in rows" :key="row.key" :row="row" />
  </ul>
</template>
