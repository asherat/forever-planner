<script setup lang="ts">
defineProps<{ url: string }>();
</script>

<template>
  <img v-if="url" class="class-icon" :src="url" alt="" width="20" height="20" loading="lazy">
</template>
