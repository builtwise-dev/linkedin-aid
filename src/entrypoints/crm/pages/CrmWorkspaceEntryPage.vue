<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import { useCrmWorkspaces } from '@/composables/useCrmWorkspaces';

const router = useRouter();
const { workspaces, activeWorkspaceId, loading } = useCrmWorkspaces();

watch(
  [loading, workspaces],
  ([isLoading, items]) => {
    if (isLoading) return;
    const workspaceId = activeWorkspaceId.value || items[0]?.id;
    if (workspaceId) void router.replace(`/${workspaceId}`);
  },
  { immediate: true },
);
</script>

<template>
  <v-container class="py-12 text-center">
    <v-progress-circular v-if="loading" indeterminate color="primary" />
    <p v-else class="text-body-1">No workspace is available for this account.</p>
  </v-container>
</template>
