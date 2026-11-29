<script setup lang="ts">
import type { PrepRow } from "../ui/profession-page.ts";
import CraftingItemLabel from "./CraftingItemLabel.vue";

defineProps<{ prep: PrepRow }>();
</script>

<template>
  <li class="guide-step panel">
    <span class="guide-step-check guide-step-range guide-step-no-check">{{ prep.range }}</span>
    <div class="guide-step-body">
      <div class="guide-step-title">
        <span :class="prep.colorClasses">{{ prep.colorText }}</span>
        <span>{{ prep.crafts }}</span>
        <CraftingItemLabel :item-id="prep.itemId" />
      </div>
      <p class="muted guide-step-reagents">{{ prep.reagents }}</p>
      <p class="guide-step-craft-first">{{ prep.keep }}</p>
    </div>
  </li>
</template>
