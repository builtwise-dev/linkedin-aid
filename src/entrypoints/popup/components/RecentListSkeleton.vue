<script lang="ts" setup>
withDefaults(defineProps<{ rows?: number }>(), { rows: 5 });
</script>

<!-- Styled in index.html, which shows the same rows until the popup is ready. -->
<template>
  <div role="status" aria-label="Loading">
    <div v-for="row in rows" :key="row" class="skeleton-row">
      <span class="skeleton-avatar" />
      <span class="skeleton-lines"><i /><i /></span>
    </div>
  </div>
</template>
