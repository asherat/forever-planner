<script setup lang="ts">
import { computed } from "vue";
import { addonNotice } from "../ui/addon-notice.ts";

const notice = computed(function noticeView() {
  return addonNotice();
});
</script>

<template>
  <p v-if="notice" class="addon-notice" role="status"><strong>Your Forever Planner addon is out of date</strong> {{ notice.versions }}, so some of your characters' data is missing. <a :href="notice.downloadUrl" target="_blank" rel="noopener">Download it</a>, replace the ForeverPlanner folder in <code>_forever_\Interface\AddOns</code>, then /reload in game and press Refresh.</p>
</template>
