<script setup lang="ts">
import { computed } from "vue";
import { addonNotice } from "../ui/addon-notice.ts";

const notice = computed(function noticeView() {
  return addonNotice();
});
</script>

<template>
  <p v-if="notice && notice.isRenamed" class="addon-notice" role="status"><strong>The Forever Planner addon is now Upgradinator</strong> {{ notice.versions }}. <a :href="notice.downloadUrl" target="_blank" rel="noopener">Download it</a>, put its Upgradinator folder in <code>_forever_\Interface\AddOns</code> and delete the old ForeverPlanner folder there, then log in with each character and press Refresh.</p>
  <p v-else-if="notice" class="addon-notice" role="status"><strong>Your Upgradinator addon is out of date</strong> {{ notice.versions }}, so some of your characters' data is missing. <a :href="notice.downloadUrl" target="_blank" rel="noopener">Download it</a>, replace the Upgradinator folder in <code>_forever_\Interface\AddOns</code>, then /reload in game and press Refresh.</p>
</template>
