<script setup lang="ts">
import { computed } from "vue";
import { addonNotice, hasUnreadableSave } from "../ui/addon-notice.ts";

const notice = computed(function noticeView() {
  return addonNotice();
});

const unreadableSave = computed(function saveUnreadable() {
  return hasUnreadableSave();
});
</script>

<template>
  <p v-if="notice" class="addon-notice" role="status"><strong>Your Upgradinator addon is out of date</strong> {{ notice.versions }}, so some of your characters' data is missing. Update it in the CurseForge app or <a :href="notice.downloadUrl" target="_blank" rel="noopener">download it from CurseForge</a>, then /reload in game and press Refresh.</p>
  <p v-if="unreadableSave" class="addon-notice" role="status"><strong>One of your Upgradinator saves couldn't be read</strong>, so its characters are as they were last time. /reload in game, then press Refresh.</p>
</template>
