<script setup lang="ts">
import { computed } from "vue";
import { addonNotice } from "../ui/addon-notice.ts";

const notice = computed(function noticeView() {
  return addonNotice();
});
</script>

<template>
  <p v-if="notice" class="addon-notice" role="status"><strong>Your Upgradinator addon is out of date</strong> {{ notice.versions }}, so some of your characters' data is missing. Update it in the CurseForge app or <a :href="notice.downloadUrl" target="_blank" rel="noopener">download it from CurseForge</a>, then /reload in game and press Refresh.</p>
</template>
