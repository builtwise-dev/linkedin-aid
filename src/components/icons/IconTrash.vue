<script lang="ts" setup>
interface Props {
  size?: string | number;
  color?: string;
}

withDefaults(defineProps<Props>(), {
  size: 18,
  color: 'currentColor',
});
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    :stroke="color"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    class="icon-trash"
  >
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="m19 6-1 14H6L5 6" />
    <path d="M10 11v5M14 11v5" />
  </svg>
</template>

<style scoped>
.icon-trash {
  display: inline-block;
  vertical-align: middle;
}
</style>
